import ExpoModulesCore

/// Whole files in the app's iCloud container. File coordination waits for a download and keeps
/// iCloud from reading a half-written file. A download can take minutes, so the calls have a queue of their own:
/// all Expo modules share the default one.
public class CloudFilesModule: Module {
  private let queue = DispatchQueue(label: "app.sveti.kioku.cloud-files", qos: .utility)

  public func definition() -> ModuleDefinition {
    Name("CloudFiles")

    AsyncFunction("isAvailable") { () -> Bool in
      FileManager.default.ubiquityIdentityToken != nil && Self.folder() != nil
    }.runOnQueue(queue)

    AsyncFunction("list") { () async throws -> [String] in
      let folder = try Self.requireFolder()
      // The query knows files of other devices before they get a place in the folder;
      // the folder knows our own files at once.
      let remote = await CloudQuery.names()
      let local = try FileManager.default.contentsOfDirectory(atPath: folder.path).map { name in
        // A file that is not downloaded yet can show up as ".name.icloud".
        name.hasPrefix(".") && name.hasSuffix(".icloud") ? String(name.dropFirst().dropLast(7)) : name
      }
      return Array(remote.union(local))
    }

    AsyncFunction("remove") { (name: String) in
      let url = try Self.requireFolder().appendingPathComponent(name)
      var coordinationError: NSError?
      var result: Result<Void, Error> = .success(())
      NSFileCoordinator().coordinate(writingItemAt: url, options: .forDeleting, error: &coordinationError) { target in
        result = Result { try FileManager.default.removeItem(at: target) }
      }
      if let coordinationError { throw coordinationError }
      try result.get()
    }.runOnQueue(queue)

    AsyncFunction("read") { (name: String, target: URL) in
      try Self.coordinate(reading: Self.requireFolder().appendingPathComponent(name)) { source in
        try? FileManager.default.removeItem(at: target)
        try FileManager.default.copyItem(at: source, to: target)
      }
    }.runOnQueue(queue)

    AsyncFunction("write") { (source: URL, name: String) in
      let data = try Data(contentsOf: source, options: .mappedIfSafe)
      try Self.coordinate(writing: Self.requireFolder().appendingPathComponent(name)) { target in
        try data.write(to: target, options: .atomic)
      }
    }.runOnQueue(queue)
  }

  private static func folder() -> URL? {
    guard let container = FileManager.default.url(forUbiquityContainerIdentifier: nil) else { return nil }
    // Outside "Documents" the files stay hidden from the Files app.
    let folder = container.appendingPathComponent("Sync", isDirectory: true)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    return folder
  }

  private static func requireFolder() throws -> URL {
    guard let folder = folder() else { throw CloudUnavailableException() }
    return folder
  }

  private static func coordinate(reading url: URL, _ body: (URL) throws -> Void) throws {
    var coordinationError: NSError?
    var result: Result<Void, Error> = .success(())
    NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &coordinationError) { actual in
      result = Result { try body(actual) }
    }
    if let coordinationError { throw coordinationError }
    try result.get()
  }

  private static func coordinate(writing url: URL, _ body: (URL) throws -> Void) throws {
    var coordinationError: NSError?
    var result: Result<Void, Error> = .success(())
    NSFileCoordinator().coordinate(writingItemAt: url, options: .forReplacing, error: &coordinationError) { actual in
      result = Result { try body(actual) }
    }
    if let coordinationError { throw coordinationError }
    try result.get()
  }
}

/// Asks iCloud once for the names of all files in the hidden part of the container.
@MainActor
private enum CloudQuery {
  static func names() async -> Set<String> {
    let query = NSMetadataQuery()
    query.searchScopes = [NSMetadataQueryUbiquitousDataScope]
    query.predicate = NSPredicate(format: "%K LIKE '*'", NSMetadataItemFSNameKey)
    let finished = NotificationCenter.default.notifications(named: .NSMetadataQueryDidFinishGathering, object: query)
    guard query.start() else { return [] }
    defer { query.stop() }
    // iCloud may never answer: then the folder alone has to do.
    let timeout = Task { @MainActor in
      try await Task.sleep(nanoseconds: 10_000_000_000)
      NotificationCenter.default.post(name: .NSMetadataQueryDidFinishGathering, object: query)
    }
    defer { timeout.cancel() }
    for await _ in finished { break }
    query.disableUpdates()
    return Set(query.results.compactMap { ($0 as? NSMetadataItem)?.value(forAttribute: NSMetadataItemFSNameKey) as? String })
  }
}

final class CloudUnavailableException: Exception, @unchecked Sendable {
  override var reason: String { "iCloud Drive is off for Kioku. Turn it on in Settings." }
}

# Autolinking finds an iOS module by its podspec; the sources are built from Package.swift.
Pod::Spec.new do |s|
  s.name = 'KeyboardLanguage'
  s.version = '1.0.0'
  s.summary = 'Opens the keyboard in the language of the field'
  s.license = 'MIT'
  s.author = 'Kioku'
  s.homepage = 'https://github.com/expo/expo'
  s.platforms = { :ios => '16.4' }
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end

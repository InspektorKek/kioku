const { withXcodeProject } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const TARGET = 'DueWidget';
const SOURCES = path.join('targets', 'due-widget');

/** Adds the widget extension from targets/due-widget to the generated Xcode project. */
module.exports = (config) =>
  withXcodeProject(config, (mod) => {
    const project = mod.modResults;
    const { projectRoot, platformProjectRoot } = mod.modRequest;
    fs.cpSync(path.join(projectRoot, SOURCES), path.join(platformProjectRoot, TARGET), { recursive: true });
    if (project.pbxTargetByName(TARGET)) return mod;

    const files = fs.readdirSync(path.join(projectRoot, SOURCES));
    const group = project.addPbxGroup(files, TARGET, TARGET);
    project.addToPbxGroup(group.uuid, project.getFirstProject().firstProject.mainGroup);

    // Adding a dependency on the target needs these sections, and a one-target project has none.
    const { objects } = project.hash.project;
    objects.PBXTargetDependency ??= {};
    objects.PBXContainerItemProxy ??= {};
    const target = project.addTarget(TARGET, 'app_extension', TARGET, `${mod.ios.bundleIdentifier}.widget`);
    project.addBuildPhase(files.filter((file) => file.endsWith('.swift')), 'PBXSourcesBuildPhase', 'Sources', target.uuid);
    project.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid);
    project.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', target.uuid);

    const lists = project.pbxXCConfigurationList()[target.pbxNativeTarget.buildConfigurationList];
    for (const { value } of lists.buildConfigurations) {
      const configuration = project.pbxXCBuildConfigurationSection()[value];
      Object.assign(configuration.buildSettings, {
        CODE_SIGN_ENTITLEMENTS: `${TARGET}/DueWidget.entitlements`,
        CODE_SIGN_STYLE: 'Automatic',
        DEVELOPMENT_TEAM: mod.ios.appleTeamId,
        GENERATE_INFOPLIST_FILE: 'NO',
        INFOPLIST_FILE: `${TARGET}/DueWidget-Info.plist`,
        IPHONEOS_DEPLOYMENT_TARGET: '17.0',
        MARKETING_VERSION: mod.version,
        SWIFT_OPTIMIZATION_LEVEL: configuration.name === 'Debug' ? '"-Onone"' : '"-O"',
        SWIFT_VERSION: '5.0',
        TARGETED_DEVICE_FAMILY: '1',
      });
    }
    return mod;
  });

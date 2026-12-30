const { withProjectBuildGradle, withGradleProperties } = require('expo/config-plugins');

const SHORT_CXX_SNIPPET = `
// Prevent Windows MAX_PATH (260-char) Ninja mkdir/Stat errors in CMake/NDK builds
// (e.g. react-native-worklets, react-native-reanimated, react-native-gesture-handler).
// AGP passes -DCMAKE_OBJECT_PATH_MAX=1024 by default, which disables CMake's automatic
// MD5 path-hashing even though Ninja 1.10 on Windows still enforces the 260-char limit.
if (System.getProperty('os.name').toLowerCase(Locale.ROOT).contains('windows')) {
  def shortCxxRoot = new File("C:/s")
  subprojects { sub ->
    def configureShortCxx = {
      def androidExt = sub.extensions.findByName("android")
      if (androidExt != null) {
        def shortKey = sub.name == "app" ? "a" : Integer.toHexString(sub.name.hashCode() & 0xffff)
        androidExt.externalNativeBuild {
          cmake {
            buildStagingDirectory = new File(shortCxxRoot, shortKey)
          }
        }
        androidExt.defaultConfig {
          externalNativeBuild {
            cmake {
              arguments "-DCMAKE_OBJECT_PATH_MAX=250"
            }
          }
        }
      }
    }
    sub.plugins.withId("com.android.library", configureShortCxx)
    sub.plugins.withId("com.android.application", configureShortCxx)
  }
}
`;

function withWindowsAndroidBuildFixes(config) {
  config = withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('CMAKE_OBJECT_PATH_MAX=250')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        'apply plugin: "expo-root-project"',
        `${SHORT_CXX_SNIPPET.trim()}\n\napply plugin: "expo-root-project"`
      );
    }
    return cfg;
  });

  config = withGradleProperties(config, (cfg) => {
    const setProp = (key, value) => {
      const existing = cfg.modResults.find((p) => p.type === 'property' && p.key === key);
      if (existing) {
        existing.value = value;
      } else {
        cfg.modResults.push({ type: 'property', key, value });
      }
    };
    setProp('org.gradle.jvmargs', '-Xmx4096m -XX:MaxMetaspaceSize=1024m -XX:+UseParallelGC');
    setProp('expo.gif.enabled', 'false');
    return cfg;
  });

  return config;
}

module.exports = withWindowsAndroidBuildFixes;

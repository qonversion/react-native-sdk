# React Native SwiftPM preview

The SwiftPM integration is for React Native's opt-in iOS flow. The SDK's
existing CocoaPods integration uses the same native bridge sources and exact
Sandwich version.

React Native invokes `autolink.js` when generating the consumer's SwiftPM
graph. The hook passes through React Native's staged header products and
references the consumer's generated iOS headers. It renders separate Swift
and Objective-C++ targets because SwiftPM cannot build both in one target.
The Sandwich version is read from the podspec, so the existing Sandwich
upgrade lane updates both package managers.

## Verify the preview or an upstream update

1. Build the JS output and create an npm archive with `npm pack` from this
   checkout. Install that archive in a clean React Native app. Use React Native
   **0.88.1** for the preview baseline.
2. Run `npx react-native spm add --deintegrate --yes` in the fixture. The command
   changes the fixture's iOS project. Check that the generated Autolinked
   package includes `QonversionReactNative` and resolves the pinned Sandwich tag.
3. Build the iOS app in Debug and Release. In the running app, check that
   `TurboModuleRegistry.get('RNQonversion')` and
   `TurboModuleRegistry.get('RNNoCodes')` both return a module. The probe does
   not need a project key.
4. Repeat with the stable upstream React Native release. Check its
   autolinking hook, product names, generated code and published package
   contents. Also build an existing CocoaPods consumer before shipping.

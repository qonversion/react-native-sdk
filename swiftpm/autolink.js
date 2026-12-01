const fs = require('node:fs');
const path = require('node:path');

const sdkRoot = path.resolve(__dirname, '..');
const packageName = 'QonversionReactNative';
const podspecPath = path.join(sdkRoot, 'qonversion-react-native-sdk.podspec');
const templatePath = path.join(__dirname, 'Package.swift.template');
const iosPath = path.join(sdkRoot, 'ios');

function readIfPresent(read, filePath) {
  try {
    return read(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  }
}

function writePackage(packageDir, manifest) {
  const sourceLink = path.join(packageDir, 'Native');
  const manifestPath = path.join(packageDir, 'Package.swift');
  const linkChanged = readIfPresent(fs.readlinkSync, sourceLink) !== iosPath;
  const manifestChanged =
    readIfPresent(
      (filePath) => fs.readFileSync(filePath, 'utf8'),
      manifestPath
    ) !== manifest;

  fs.mkdirSync(path.join(packageDir, 'include'), { recursive: true });
  if (!linkChanged && !manifestChanged) return;

  // Xcode can read this package while React Native refreshes autolinking.
  const tempDir = fs.mkdtempSync(
    path.join(path.dirname(packageDir), '.qonversion-')
  );
  try {
    if (linkChanged) {
      const tempLink = path.join(tempDir, 'Native');
      fs.symlinkSync(iosPath, tempLink, 'dir');
      fs.renameSync(tempLink, sourceLink);
    }
    if (manifestChanged) {
      const tempManifest = path.join(tempDir, 'Package.swift');
      fs.writeFileSync(tempManifest, manifest);
      fs.renameSync(tempManifest, manifestPath);
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

module.exports = function autolink({ outputDir, react }) {
  const codegen = react?.products?.find(
    ({ name }) => name === 'ReactAppHeaders'
  );
  if (!react?.packageRef || !codegen) {
    throw new Error(
      'Qonversion SwiftPM requires React Native and its generated iOS headers. Run React Native SwiftPM setup with codegen enabled.'
    );
  }

  const match = fs
    .readFileSync(podspecPath, 'utf8')
    .match(/s\.dependency "QonversionSandwich", "(\d+\.\d+\.\d+)"/);
  if (!match) {
    throw new Error(
      'Qonversion SwiftPM could not read the exact Sandwich version from the podspec.'
    );
  }

  const packagePath = path.join('plugins', packageName);
  const packageDir = path.join(outputDir, packagePath);
  const relativePath = (absolutePath) =>
    JSON.stringify(path.relative(packageDir, absolutePath));
  const reactPackage = react.packageRef;
  const reactDependency = reactPackage.path
    ? `.package(name: ${JSON.stringify(reactPackage.name)}, path: ${relativePath(reactPackage.path)})`
    : `.package(url: ${JSON.stringify(reactPackage.url)}, exact: ${JSON.stringify(reactPackage.version)})`;
  const headerDependencies = react.products
    .map(
      ({ name, package: dependency }) =>
        `    .product(name: ${JSON.stringify(name)}, package: ${JSON.stringify(dependency)}),`
    )
    .join('\n');

  const manifest = fs
    .readFileSync(templatePath, 'utf8')
    .replace('__REACT_DEPENDENCY__', () => reactDependency)
    .replace('__CODEGEN_NAME__', () => JSON.stringify(codegen.package))
    .replace('__CODEGEN_PATH__', () =>
      relativePath(path.resolve(outputDir, '..', 'ios'))
    )
    .replace('__HEADER_DEPENDENCIES__', () => headerDependencies)
    .replace('__SANDWICH_VERSION__', () => match[1]);

  writePackage(packageDir, manifest);
  return {
    packageDependencies: [{ name: packageName, path: packagePath }],
    productDependencies: [{ name: packageName, package: packageName }],
    watchPaths: [
      path.join(__dirname, 'autolink.js'),
      templatePath,
      podspecPath,
    ],
  };
};

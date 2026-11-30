// react-native-app-core lists react-native-fs as a peer for its git update mode, so npm installs it.
// Manganova updates from zip bundles only and uses @dr.pogodin/react-native-fs, so the old module is not linked.
module.exports = {
  dependencies: {
    'react-native-fs': { platforms: { android: null, ios: null } },
  },
};

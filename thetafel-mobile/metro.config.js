// Expo's default Metro config plus Sentry's serializer, which stamps every
// bundle with an id so crash reports can be matched to their source maps.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);

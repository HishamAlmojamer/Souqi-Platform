/**
 * React Native surface used by the app. It re-exports everything from
 * react-native and overrides <Text> / <TextInput> with localized versions so
 * existing screens translate automatically without touching every label.
 */
export * from 'react-native';
export { Text } from './Text';
export { TextInput } from './TextInput';

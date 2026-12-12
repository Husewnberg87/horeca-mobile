import { useColorScheme } from 'react-native';
import { palettes } from '.';

export const useColors = () => palettes[useColorScheme() === 'dark' ? 'dark' : 'light'];

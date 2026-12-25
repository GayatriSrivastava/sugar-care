import React from 'react';
import Svg, { Circle, Path, Rect, G } from 'react-native-svg';
import { COLORS } from '../constants/theme';

export function SugarCareLogo({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Rect width="48" height="48" rx="14" fill={COLORS.primary} />
      <Path
        d="M24 35C24 35 12 27.5 12 18.5C12 14.91 14.91 12 18.5 12C20.66 12 22.58 13.06 23.75 14.68L24 15.03L24.25 14.68C25.42 13.06 27.34 12 29.5 12C33.09 12 36 14.91 36 18.5C36 27.5 24 35 24 35Z"
        fill={COLORS.white}
      />
      <Path
        d="M24 19V27M20 23H28"
        stroke={COLORS.primary}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function PatientHeroIllustration({ width = 140, height = 110 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 160 120" fill="none">
      <Circle cx="80" cy="60" r="52" fill={COLORS.primaryLight} />
      {/* Older adult figure */}
      <Circle cx="65" cy="42" r="16" fill="#F2C6A0" />
      <Path d="M49 38C49 29.16 56.16 22 65 22C73.84 22 81 29.16 81 38" stroke="#E2E8F0" strokeWidth="6" strokeLinecap="round" />
      <Path d="M41 96C41 78.33 51.75 66 65 66C78.25 66 89 78.33 89 96" fill={COLORS.primary} />
      {/* Phone in hand */}
      <Rect x="84" y="48" width="32" height="50" rx="6" fill={COLORS.darkTeal} />
      <Rect x="87" y="53" width="26" height="38" rx="3" fill={COLORS.white} />
      <Path d="M93 72L98 67L102 71L108 63" stroke={COLORS.success} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Heart badge */}
      <Circle cx="118" cy="36" r="12" fill={COLORS.white} />
      <Path
        d="M118 41C118 41 112 37.2 112 33.6C112 31.8 113.4 30.5 115 30.5C116.1 30.5 117.1 31.1 117.7 32L118 32.4L118.3 32C118.9 31.1 119.9 30.5 121 30.5C122.6 30.5 124 31.8 124 33.6C124 37.2 118 41 118 41Z"
        fill={COLORS.danger}
      />
    </Svg>
  );
}

export function FamilyHeroIllustration({ width = 140, height = 110 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 160 120" fill="none">
      <Circle cx="80" cy="60" r="52" fill="#E8F5EE" />
      {/* Supporting family member left */}
      <Circle cx="52" cy="48" r="13" fill="#E8B490" />
      <Path d="M34 94C34 79 42 68 52 68C62 68 70 79 70 94" fill={COLORS.darkTeal} />
      {/* Supporting family member right */}
      <Circle cx="108" cy="48" r="13" fill="#F2C6A0" />
      <Path d="M90 94C90 79 98 68 108 68C118 68 126 79 126 94" fill={COLORS.success} />
      {/* Center elder */}
      <Circle cx="80" cy="42" r="15" fill="#F5D0B0" />
      <Path d="M66 37C66 29.27 72.27 23 80 23C87.73 23 94 29.27 94 37" stroke="#E2E8F0" strokeWidth="5" strokeLinecap="round" />
      <Path d="M58 96C58 78 67.85 65 80 65C92.15 65 102 78 102 96" fill={COLORS.primary} />
      {/* Connection arc */}
      <Path d="M52 24C68 12 92 12 108 24" stroke={COLORS.primary} strokeWidth="2.5" strokeDasharray="4 4" strokeLinecap="round" />
    </Svg>
  );
}

export function EmptyStateIllustration({ width = 120, height = 96 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 140 110" fill="none">
      <Circle cx="70" cy="55" r="44" fill={COLORS.primaryLight} />
      <Rect x="42" y="30" width="56" height="54" rx="10" fill={COLORS.white} stroke={COLORS.border} strokeWidth="2" />
      <G stroke={COLORS.textSecondary} strokeWidth="2.5" strokeLinecap="round">
        <Path d="M54 48H86" />
        <Path d="M54 58H78" />
        <Path d="M54 68H70" />
      </G>
      <Circle cx="96" cy="78" r="14" fill={COLORS.primary} />
      <Path d="M96 72V84M90 78H102" stroke={COLORS.white} strokeWidth="2.5" strokeLinecap="round" />
    </Svg>
  );
}

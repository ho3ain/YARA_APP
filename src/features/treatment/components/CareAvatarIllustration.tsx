import React from "react";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { CareAvatarId } from "../avatar/careAvatar";

/** Small, local vector illustrations; the background is owned by the host. */
export function CareAvatarIllustration({ persona, size = 64 }: { persona: CareAvatarId; size?: number }) {
  const theme = useAppTheme();
  const ink = theme.colors.avatar.ink;
  const skin = theme.colors.avatar.face;
  const hair = persona === "elderWoman" || persona === "elderMan" ? theme.colors.avatar.hairSoft : ink;
  const animal = ["dog", "cat", "fox", "rabbit", "bear"].includes(persona);
  if (animal) return (
    <Svg width={size} height={size} viewBox="0 0 80 80" accessibilityElementsHidden>
      {persona === "rabbit" ? <><Ellipse cx="28" cy="18" rx="6" ry="17" fill={skin} stroke={ink} strokeWidth="2" /><Ellipse cx="52" cy="18" rx="6" ry="17" fill={skin} stroke={ink} strokeWidth="2" /></> :
       persona === "bear" ? <><Circle cx="19" cy="25" r="9" fill={skin} stroke={ink} strokeWidth="2" /><Circle cx="61" cy="25" r="9" fill={skin} stroke={ink} strokeWidth="2" /></> :
       <><Path d={persona === "dog" ? "M18 24 Q7 21 10 46 Q12 54 21 48 Z" : "M16 36 L18 14 L34 27 Z"} fill={hair} /><Path d={persona === "dog" ? "M62 24 Q73 21 70 46 Q68 54 59 48 Z" : "M64 36 L62 14 L46 27 Z"} fill={hair} /></>}
      <Ellipse cx="40" cy="45" rx="25" ry="23" fill={skin} stroke={ink} strokeWidth="2" />
      {persona === "fox" ? <Path d="M16 43 Q19 62 40 67 Q61 62 64 43 Q53 52 40 47 Q27 52 16 43" fill={theme.colors.background.surface} /> : null}
      <Circle cx="31" cy="42" r="2" fill={ink} /><Circle cx="49" cy="42" r="2" fill={ink} />
      <Ellipse cx="40" cy="51" rx="4" ry="3" fill={ink} /><Path d="M36 57 Q40 60 44 57" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
  const longHair = persona === "woman" || persona === "elderWoman" || persona === "girl";
  const baby = persona === "baby";
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80" accessibilityElementsHidden>
      <Path d="M15 80 Q18 60 40 59 Q62 60 65 80" fill={ink} />
      {!baby && longHair ? <Path d="M19 35 Q16 10 40 10 Q64 10 61 35 L63 60 L17 60 Z" fill={hair} /> : null}
      <Ellipse cx="40" cy="38" rx={baby ? "21" : "20"} ry="23" fill={skin} stroke={ink} strokeWidth="2" />
      {!baby ? <Path d={longHair ? "M20 33 Q18 10 40 10 Q62 10 60 33 Q52 28 48 22 Q37 32 20 33" : "M20 33 Q20 12 40 12 Q60 12 60 33 Q49 24 39 28 Q29 32 20 33"} fill={hair} /> : <Path d="M40 16 Q50 8 49 18" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" />}
      <Circle cx="32" cy="39" r="2" fill={ink} /><Circle cx="48" cy="39" r="2" fill={ink} />
      <Path d="M35 49 Q40 53 45 49" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" />
      {(persona === "elderWoman" || persona === "elderMan") ? <><Circle cx="32" cy="39" r="6" fill="none" stroke={ink} strokeWidth="1.5" /><Circle cx="48" cy="39" r="6" fill="none" stroke={ink} strokeWidth="1.5" /><Path d="M38 39 H42" stroke={ink} strokeWidth="1.5" /></> : null}
      {persona === "man" ? <Path d="M32 46 Q36 43 40 46 Q44 43 48 46" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" /> : null}
      {persona === "boy" ? <Path d="M35 13 L41 7 L42 15" fill={ink} /> : null}
      {persona === "girl" ? <Circle cx="21" cy="25" r="4" fill={theme.colors.avatar.peach} stroke={ink} strokeWidth="1.5" /> : null}
    </Svg>
  );
}

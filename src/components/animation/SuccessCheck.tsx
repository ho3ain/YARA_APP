/**
 * SuccessCheck — the BASE YARA animation (B13 §7.2).
 *
 * One calm, medical, premium moment: the ring draws itself, then the check —
 * no confetti, no bounce, no gamification. ~600ms at 60fps, brand-token
 * colored through the adapter's colorFilters.
 *
 * THE ACCESSIBILITY CONTRACT (non-negotiable): the animation is decorative.
 * The caller MUST render the meaning as text next to it
 * («آیتم با موفقیت ثبت شد»), and this component hides itself from screen
 * readers. If a caller cannot provide that text twin, it must not use this
 * component.
 */
import successCheckAsset from "./assets/successCheck.json";
import { LottieAnimation } from "./LottieAnimation";

export function SuccessCheck({
  size = 96,
  style,
  testID = "success-check",
}: {
  size?: number;
  style?: import("react-native").StyleProp<import("react-native").ViewStyle>;
  testID?: string;
}) {
  return (
    <LottieAnimation
      source={successCheckAsset}
      size={size}
      style={style}
      testID={testID}
      // Decorative — the paired text carries the meaning (see contract above).
    />
  );
}

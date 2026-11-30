import React from "react";

import { WaveHeader } from "@/src/components/ui/WaveHeader";

type Props = {
  title: string;
};

/**
 * Treatment hub header — the brand band.
 *
 * One centred title over the teal→turquoise gradient that flows into the page
 * through a drawn wave (see WaveHeader). The hamburger and settings controls
 * live in the tab bar and the account screen; they were removed here so the
 * top of this screen has exactly one meaning: the plan's name.
 */
export function TreatmentHomeHeader({ title }: Props) {
  return (
    <WaveHeader
      title={title}
      tone="primary"
      variant="flat"
      corners="none"
      testID="treatment-home-header"
    />
  );
}

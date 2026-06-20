export const motion = {
  duration: {
    fast: 150,
    normal: 250,
    slow: 350,
  },

  easing: {
    standard: "cubic-bezier(0.4, 0, 0.2, 1)",
  },
} as const;

export type Motion = typeof motion;

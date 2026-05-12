export const validationMessages = {
  required: "This field is required",
  invalidEmail: "Please enter a valid email address",
  invalidPhone: "Please enter a valid phone number",
  minLength: (count: number) => `Must be at least ${count} characters`,
  maxLength: (count: number) => `Must be at most ${count} characters`,
  minValue: (count: number) => `Must be at least ${count}`,
  maxValue: (count: number) => `Must be at most ${count}`,
  invalidDate: "Invalid date",
  invalidTime: "Invalid time",
  invalidSelection: "Please select a valid option",
};

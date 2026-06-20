export type MedItem = {
  id: string;
  name: string;
  dosage: string;
  time: string; // "08:30"
  status: "due" | "missed" | "upcoming" | "taken";
};

export function sortMedications(meds: MedItem[]) {
  // اول Due Now → Missed → Upcoming → Taken
  const order = { due: 0, missed: 1, upcoming: 2, taken: 3 };
  return meds.sort((a, b) => order[a.status] - order[b.status]);
}

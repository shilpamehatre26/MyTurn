export type CourseLevel = "UG" | "PG";

export interface CourseOption {
  value: string;
  label: string;
  level: CourseLevel;
  termLabel: "Academic year" | "Part";
  terms: string[];
}

const UG_YEARS = ["First Year", "Second Year", "Third Year"];
const FOUR_YEARS = ["First Year", "Second Year", "Third Year", "Fourth Year"];
const PG_PARTS = ["First Year", "Second Year"];
const PG_YEARS = ["First Year", "Second Year"];

export const COURSES: CourseOption[] = [
  { value: "BSc Information Technology", label: "BSc Information Technology", level: "UG", termLabel: "Academic year", terms: UG_YEARS },
  { value: "BSc Computer Science", label: "BSc Computer Science", level: "UG", termLabel: "Academic year", terms: UG_YEARS },
  { value: "BSc Data Science", label: "BSc Data Science", level: "UG", termLabel: "Academic year", terms: UG_YEARS },
  { value: "BSc Artificial Intelligence", label: "BSc Artificial Intelligence", level: "UG", termLabel: "Academic year", terms: UG_YEARS },
  { value: "BCA", label: "BCA", level: "UG", termLabel: "Academic year", terms: UG_YEARS },
  { value: "BCom", label: "BCom", level: "UG", termLabel: "Academic year", terms: UG_YEARS },
  { value: "BA", label: "BA", level: "UG", termLabel: "Academic year", terms: UG_YEARS },
  { value: "BBA", label: "BBA", level: "UG", termLabel: "Academic year", terms: UG_YEARS },
  { value: "BTech / BE", label: "BTech / BE", level: "UG", termLabel: "Academic year", terms: FOUR_YEARS },
  { value: "Other (UG)", label: "Other", level: "UG", termLabel: "Academic year", terms: UG_YEARS },

  { value: "MSc Data Science and Artificial Intelligence", label: "MSc Data Science and Artificial Intelligence", level: "PG", termLabel: "Academic year", terms: PG_PARTS },
  { value: "MSc Information Technology", label: "MSc Information Technology", level: "PG", termLabel: "Academic year", terms: PG_PARTS },
  { value: "MSc Computer Science", label: "MSc Computer Science", level: "PG", termLabel: "Academic year", terms: PG_PARTS },
  { value: "MCA", label: "MCA", level: "PG", termLabel: "Academic year", terms: PG_YEARS },
  { value: "MCom", label: "MCom", level: "PG", termLabel: "Academic year", terms: PG_PARTS },
  { value: "MA", label: "MA", level: "PG", termLabel: "Academic year", terms: PG_PARTS },
  { value: "MBA", label: "MBA", level: "PG", termLabel: "Academic year", terms: PG_YEARS },
  { value: "MTech / ME", label: "MTech / ME", level: "PG", termLabel: "Academic year", terms: PG_YEARS },
  { value: "Other (PG)", label: "Other", level: "PG", termLabel: "Academic year", terms: PG_YEARS },
];

export const UG_COURSES = COURSES.filter((course) => course.level === "UG");
export const PG_COURSES = COURSES.filter((course) => course.level === "PG");

export function findCourse(value: string): CourseOption | undefined {
  return COURSES.find((course) => course.value === value);
}


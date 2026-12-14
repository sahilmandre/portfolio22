import {
  FaSchool,
  FaFutbol,
  FaGraduationCap,
  FaLaptopCode,
  FaBriefcase,
  FaBuilding,
  FaStar,
} from 'react-icons/fa'

// JOURNEY[i].icon -> icon component (shared by the timeline and the 3D HUD).
export const JOURNEY_ICONS = {
  school: FaSchool,
  football: FaFutbol,
  college: FaGraduationCap,
  code: FaLaptopCode,
  briefcase: FaBriefcase,
  building: FaBuilding,
  spark: FaStar,
}

export const journeyIcon = (key) => JOURNEY_ICONS[key] || FaStar

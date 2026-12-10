/* eslint-disable react/prop-types */
import { Award, BookOpen, Flame, Target, Trophy, Zap } from "lucide-react";

/**
 * Maps badge icon identifiers from `BADGES` to Lucide React icons.
 */
export function BadgeIcon({ name, className = "w-5 h-5" }) {
  switch (name) {
    case "Flame":
      return <Flame className={className} />;
    case "Target":
      return <Target className={className} />;
    case "BookOpen":
      return <BookOpen className={className} />;
    case "Zap":
      return <Zap className={className} />;
    case "Trophy":
      return <Trophy className={className} />;
    default:
      return <Award className={className} />;
  }
}

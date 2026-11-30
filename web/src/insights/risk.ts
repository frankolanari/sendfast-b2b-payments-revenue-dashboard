/** The Account 360 title (replaced by figures with that page). */
import type { Row } from "@/api/useCard";
import { cap, type Insight } from "./common";

export function accountInsight(profile: Row | undefined): Insight {
  if (!profile) return { title: "Pick an account to see its story" };
  if (profile.churn_type)
    return {
      title: `${String(profile.name)} has churned (${cap(profile.churn_type).toLowerCase()})`,
    };
  const status = profile.health_status
    ? cap(String(profile.health_status).replace("_", " ")).toLowerCase()
    : "not yet live";
  return {
    title: `${String(profile.name)} is ${status === "healthy" || status === "at risk" ? status : status === "watch" ? "on watch" : status}`,
  };
}

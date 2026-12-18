// OWNER: Part B. What a Santa may see about a recipient: only what the recipient agreed to share.
import type { Profile, RecipientView } from "@santashift/contracts";

export function toRecipientView(displayName: string, profile: Profile): RecipientView {
  const share = profile.shareWithSanta;
  return {
    displayName,
    city: share.city ? profile.city : undefined,
    questionnaire: share.questionnaire ? profile.questionnaire : undefined,
    practical: profile.practical.filter((i) => i.name.trim()),
    dream: share.dream ? profile.dream : undefined,
    surpriseMe: profile.surpriseMe,
  };
}

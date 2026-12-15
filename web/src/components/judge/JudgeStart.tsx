"use client";

import { JudgeCard } from "@/components/app/JudgeCard";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/States";
import { useSession } from "@/lib/session";

/** The walkthrough needs a Judge Mode merchant, which signs every step without prompts. */
export function JudgeStart() {
  const { merchant, signOut } = useSession();
  if (merchant?.kind === "freighter")
    return (
      <Notice
        title="The walkthrough runs in Judge Mode"
        action={
          <button type="button" className={buttonClass("ink")} onClick={signOut}>
            Disconnect Freighter
          </button>
        }
      >
        Each scenario signs several transactions in a row, so it uses a temporary Testnet merchant instead of a Freighter prompt for every step. Your
        Freighter contract stays saved in this browser.
      </Notice>
    );
  return <JudgeCard />;
}

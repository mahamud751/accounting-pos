"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { JournalStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  approveAndPostJournalAction,
  rejectJournalAction,
  reverseJournalAction,
} from "@/lib/actions/journal-actions";

export function JournalActions({
  journalId,
  status,
  isSubmitter,
}: {
  journalId: string;
  status: JournalStatus;
  isSubmitter: boolean;
}) {
  const [reason, setReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [showReverse, setShowReverse] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(promise: Promise<{ error?: string; success?: string }>) {
    startTransition(async () => {
      const result = await promise;
      if (result.error) toast.error(result.error);
      else if (result.success) toast.success(result.success);
    });
  }

  if (status === "SUBMITTED") {
    return (
      <div className="flex flex-col gap-3">
        {isSubmitter && (
          <p className="rounded-xl bg-warning-bg px-3 py-2.5 text-xs text-warning">
            Maker-checker: you submitted this journal, so you cannot also approve it.
          </p>
        )}
        {!showReject ? (
          <div className="flex gap-2">
            <Button
              disabled={pending || isSubmitter}
              onClick={() => run(approveAndPostJournalAction(journalId))}
            >
              Approve &amp; post
            </Button>
            <Button variant="outline" disabled={pending || isSubmitter} onClick={() => setShowReject(true)}>
              Reject
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Textarea
              placeholder="Reason for rejection"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
            />
            <div className="flex gap-2">
              <Button
                variant="destructive"
                disabled={pending || !reason}
                onClick={() => run(rejectJournalAction(journalId, reason))}
              >
                Confirm reject
              </Button>
              <Button variant="ghost" onClick={() => setShowReject(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (status === "POSTED") {
    return !showReverse ? (
      <Button variant="outline" disabled={pending} onClick={() => setShowReverse(true)}>
        Reverse journal
      </Button>
    ) : (
      <div className="flex flex-col gap-2">
        <Textarea
          placeholder="Reason for reversal"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={2}
        />
        <div className="flex gap-2">
          <Button
            variant="destructive"
            disabled={pending || !reason}
            onClick={() => run(reverseJournalAction(journalId, reason))}
          >
            Confirm reversal
          </Button>
          <Button variant="ghost" onClick={() => setShowReverse(false)}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return null;
}

"use client";

import { useEffect, useRef } from "react";
import { focusId, readFocus, scrollToFocus } from "./focus";

// A notice about one group (?group=5) on a list page: once the list is drawn (`ready`), call `open(groupId)` (to open the row, if it can open)
// when the group is in the list, then scroll to its row (it carries id={focusId.group(group_id)}) and mark it. Runs once.
export function useFocusGroup(ready: boolean, groupIds: number[], open?: (groupId: number) => void) {
  const done = useRef(false);
  const latest = useRef(open);

  useEffect(() => {
    latest.current = open;
  });

  const key = groupIds.join(",");

  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;

    const wanted = readFocus().group;

    if (!wanted || !key.split(",").includes(String(wanted))) return;

    queueMicrotask(() => latest.current?.(wanted));
    scrollToFocus(focusId.group(wanted));
  }, [ready, key]);
}

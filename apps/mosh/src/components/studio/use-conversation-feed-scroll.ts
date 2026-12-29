'use client';
import { useCallback, useEffect, useRef } from 'react';
export function useConversationFeedScroll({
  conversationSubjectId,
  generating,
  timelineGroups,
  hasMoreTimeline,
  loadingMoreTimeline,
  onLoadMoreTimeline,
}: {
  conversationSubjectId: string | null;
  generating: boolean;
  timelineGroups: unknown;
  hasMoreTimeline: boolean;
  loadingMoreTimeline: boolean;
  onLoadMoreTimeline: () => void;
}) {
  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const topSentinelRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const pendingStickScrollRafRef = useRef<number | null>(null);
  const pendingOlderLoadScrollHeightRef = useRef<number | null>(null);
  const cancelPendingStickScroll = () => {
    if (pendingStickScrollRafRef.current != null) {
      cancelAnimationFrame(pendingStickScrollRafRef.current);
      pendingStickScrollRafRef.current = null;
    }
  };
  const triggerLoadOlder = useCallback(() => {
    const node = feedScrollRef.current;
    if (!node || !hasMoreTimeline || loadingMoreTimeline || pendingOlderLoadScrollHeightRef.current != null) {
      return;
    }
    pendingOlderLoadScrollHeightRef.current = node.scrollHeight;
    stickToBottomRef.current = false;
    onLoadMoreTimeline();
  }, [hasMoreTimeline, loadingMoreTimeline, onLoadMoreTimeline]);
  useEffect(() => {
    const node = feedScrollRef.current;
    if (!node) return;
    const onScroll = () => {
      cancelPendingStickScroll();
      const distanceFromBottom = node.scrollHeight - node.scrollTop - node.clientHeight;
      stickToBottomRef.current = distanceFromBottom < 96;
    };
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelPendingStickScroll();
      node.removeEventListener('scroll', onScroll);
    };
  }, []);
  useEffect(() => {
    const root = feedScrollRef.current;
    const sentinel = topSentinelRef.current;
    if (!root || !sentinel || !hasMoreTimeline) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!stickToBottomRef.current && entries.some((entry) => entry.isIntersecting)) {
          triggerLoadOlder();
        }
      },
      { root, rootMargin: '1200px 0px 0px 0px', threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreTimeline, loadingMoreTimeline, triggerLoadOlder]);
  useEffect(() => {
    const previousScrollHeight = pendingOlderLoadScrollHeightRef.current;
    const node = feedScrollRef.current;
    if (previousScrollHeight == null || !node || loadingMoreTimeline) {
      return;
    }
    pendingOlderLoadScrollHeightRef.current = null;
    requestAnimationFrame(() => {
      const nextNode = feedScrollRef.current;
      if (!nextNode) return;
      nextNode.scrollTop += Math.max(0, nextNode.scrollHeight - previousScrollHeight);
    });
  }, [loadingMoreTimeline, timelineGroups]);
  useEffect(() => {
    const node = feedScrollRef.current;
    if (!node || !conversationSubjectId) return;
    stickToBottomRef.current = true;
    cancelPendingStickScroll();
    pendingStickScrollRafRef.current = requestAnimationFrame(() => {
      pendingStickScrollRafRef.current = null;
      const n = feedScrollRef.current;
      if (n && stickToBottomRef.current) {
        n.scrollTop = n.scrollHeight;
      }
    });
  }, [conversationSubjectId]);
  useEffect(() => {
    const node = feedScrollRef.current;
    if (!node || !conversationSubjectId) return;
    if (generating) {
      cancelPendingStickScroll();
      return;
    }
    if (!stickToBottomRef.current) return;
    cancelPendingStickScroll();
    pendingStickScrollRafRef.current = requestAnimationFrame(() => {
      pendingStickScrollRafRef.current = null;
      const n = feedScrollRef.current;
      if (n && stickToBottomRef.current) {
        n.scrollTop = n.scrollHeight;
      }
    });
  }, [conversationSubjectId, generating, timelineGroups]);
  return { feedScrollRef, topSentinelRef, triggerLoadOlder };
}

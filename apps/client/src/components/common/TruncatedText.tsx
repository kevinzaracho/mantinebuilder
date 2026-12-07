/**
 * TruncatedText - Text component that shows tooltip only when text is truncated.
 *
 * Monitors the element width and displays a tooltip with the full text
 * when it overflows its container.
 */

import { useCallback, useEffect, useState } from "react";
import { Text, Tooltip, type TextProps } from "@mantine/core";
import { useResizeObserver } from "@mantine/hooks";

export interface TruncatedTextProps extends TextProps {
  /** Text content */
  children: string;
}

export function TruncatedText({ children, ...props }: TruncatedTextProps) {
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [element, setElement] = useState<HTMLParagraphElement | null>(null);
  // Mantine 9 returns a callback ref (not a ref object), so the node is kept in state
  // and forwarded to the resize observer through the same callback.
  const [observeRef, rect] = useResizeObserver<HTMLParagraphElement>();
  const ref = useCallback(
    (node: HTMLParagraphElement | null) => {
      observeRef(node);
      setElement(node);
    },
    [observeRef],
  );

  // Check overflow whenever size changes
  useEffect(() => {
    if (element) {
      setIsOverflowing(element.scrollWidth > element.clientWidth);
    }
  }, [element, rect.width, children]);

  return (
    <Tooltip label={children} openDelay={500} disabled={!isOverflowing}>
      <Text ref={ref} truncate="end" {...props}>
        {children}
      </Text>
    </Tooltip>
  );
}

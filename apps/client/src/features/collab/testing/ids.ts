/**
 * Test ids. The client's test setup replaces `crypto.randomUUID` with a non-UUID generator, and
 * the schemas require UUID node ids, so tests build RFC 4122 v4 UUIDs themselves.
 */
export function testUuid(): string {
  const hex = (digits: number) =>
    Array.from({ length: digits }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  const variant = ["8", "9", "a", "b"][Math.floor(Math.random() * 4)];
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`;
}

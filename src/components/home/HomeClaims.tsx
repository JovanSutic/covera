/**
 * The claims block — p1 stub.
 *
 * p1 only needs the registry and the page to agree that `claims` is a section, so this
 * renders the section root with its scroll offset and nothing else. p2 replaces the body
 * entirely with the real block (D14).
 */
export function HomeClaims(): React.JSX.Element {
  return <section id="claims" className="scroll-mt-12 px-4 py-16 sm:py-20" />;
}

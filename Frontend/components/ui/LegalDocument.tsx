import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Props = { title: string; body: string; effectiveOn: string };

const LegalDocument = ({ title, body, effectiveOn }: Props) => {
  const formattedEffectiveOn = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${effectiveOn}T00:00:00Z`));

  return (
    <div>
      <header className="bg-primary px-4 py-12 text-white sm:px-6 md:py-16 lg:px-8">
        <div className="section-inner">
          <p className="text-sm font-bold tracking-widest text-accent">LEGAL</p>
          <h1 className="mt-2 font-jakarta text-4xl font-bold capitalize tracking-tighter sm:text-6xl lg:text-8xl">
            {title}
          </h1>
          <p className="mt-4 text-sm text-white/75">
            Effective <time dateTime={effectiveOn}>{formattedEffectiveOn}</time>
          </p>
        </div>
      </header>

      <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            h2: ({ children }) => (
              <h2 className="mt-10 border-b border-primary/10 pb-2 font-jakarta text-2xl font-bold text-primary sm:text-3xl">
                {children}
              </h2>
            ),
            h3: ({ children }) => (
              <h3 className="mt-7 font-jakarta text-xl font-bold text-primary sm:text-2xl">
                {children}
              </h3>
            ),
            p: ({ children }) => (
              <p className="mt-4 text-base leading-7 text-text-medium">
                {children}
              </p>
            ),
            ul: ({ children }) => (
              <ul className="mt-4 list-disc space-y-2 pl-6 text-base leading-7 text-text-medium marker:text-primary">
                {children}
              </ul>
            ),
            ol: ({ children }) => (
              <ol className="mt-4 list-decimal space-y-2 pl-6 text-base leading-7 text-text-medium marker:font-semibold marker:text-primary">
                {children}
              </ol>
            ),
            li: ({ children }) => <li className="pl-1">{children}</li>,
            a: ({ children, href }) => (
              <a
                href={href}
                className="text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
              >
                {children}
              </a>
            ),
            strong: ({ children }) => (
              <strong className="font-semibold text-text-dark">
                {children}
              </strong>
            ),
            table: ({ children }) => (
              <div className="my-6 overflow-x-auto">
                <table className="w-full min-w-xl text-left text-sm">
                  {children}
                </table>
              </div>
            ),
            th: ({ children }) => (
              <th className="bg-primary/5 px-4 py-3 font-semibold text-primary">
                {children}
              </th>
            ),
            td: ({ children }) => (
              <td className="border-t border-primary/10 px-4 py-3 align-top leading-6 text-text-medium">
                {children}
              </td>
            ),
          }}
        >
          {body}
        </ReactMarkdown>
      </article>
    </div>
  );
};

export default LegalDocument;

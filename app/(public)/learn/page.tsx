import { pageMetadata } from "@/lib/seo";
import data from "./data.json";

export const metadata = pageMetadata({
  title: "Free video lessons and walkthroughs | The Classes",
  description: "Free Sindh Board Class 9 and 10 video lessons and interactive A Level past-paper walkthroughs from The Classes.",
  path: "/learn",
});

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Learn</h1>
      <p className="mt-2">Open a subject, then pick a lesson. Free, no login needed.</p>
      {data.map((section) => (
        <section key={section.title} className="mt-8">
          <h2 className="text-xl font-semibold">{section.title}</h2>
          {section.groups.map((group) => (
            <details key={group.title} className="mt-2 rounded-lg border px-3">
              <summary className="cursor-pointer py-3 font-medium">{group.title} ({group.links.length})</summary>
              <ul className="pb-3">
                {group.links.map(([label, href]) => (
                  <li key={href}>
                    <a className="block py-2 underline" href={href} target="_blank" rel="noopener noreferrer">{label}</a>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </section>
      ))}
    </div>
  );
}

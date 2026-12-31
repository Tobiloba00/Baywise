import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata: Metadata = { title: "Photo credits", description: "Who took the photos used in Baywise, and the licenses they are used under." };

const unsplash = [
  ["Mechanic working on a car engine", "Sten Rademaker", "https://unsplash.com/photos/mechanic-working-on-car-engine-UZUzvJEvKnI", "Landing page, top"],
  ["Two men looking at a car engine", "Vitaly Gariev", "https://unsplash.com/photos/men-looking-at-car-engine-TfuexoqLZHA", "Landing page, front desk"],
  ["Mechanic inspecting a car engine", "Kate Ibragimova", "https://unsplash.com/photos/mechanic-inspecting-car-engine-bEGTsOCnHro", "Landing page, technicians"],
  ["Cars being repaired in a workshop", "Winston Chen", "https://unsplash.com/photos/cars-being-repaired-in-a-workshop-VdXnpwrp1qc", "Landing page, job board"],
] as const;

/** Every photo Baywise shows, who took it, and the license it is used under. */
export default function Credits() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 lg:py-16">
      <Link href="/" aria-label="Baywise home"><Logo /></Link>
      <h1 className="mt-10 text-[3rem] leading-[0.9] lg:text-[4rem]">Photo credits</h1>
      <p className="mt-4 text-lg text-ink-2">Baywise uses photos taken by other people. This page says who took them and under which license.</p>

      <section className="mt-10">
        <h2 className="text-[1.75rem]">Photos on the landing page</h2>
        <p className="mt-2 text-ink-2">From Unsplash, used under the <a href="https://unsplash.com/license" className="link" target="_blank" rel="noopener noreferrer license">Unsplash License</a>.</p>
        <div className="panel mt-4 overflow-hidden">
          <table className="data-table">
            <thead><tr><th>Photo</th><th>Photographer</th><th>Where it is used</th></tr></thead>
            <tbody>
              {unsplash.map(([what, who, href, where]) => (
                <tr key={href}><td><a href={href} className="link" target="_blank" rel="noopener noreferrer">{what}</a></td><td>{who}</td><td className="text-muted">{where}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-[1.75rem]">Photos of cars</h2>
        <p className="mt-2 text-ink-2">
          Cars in Baywise show a photo of their model and year, found on <a href="https://commons.wikimedia.org" className="link" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>. Each one is the work of the photographer who uploaded it, and is used under the license that photographer chose, most often a <a href="https://creativecommons.org/licenses/by-sa/4.0/" className="link" target="_blank" rel="noopener noreferrer license">Creative Commons Attribution-ShareAlike</a> license.
        </p>
        <p className="mt-3 text-ink-2">The photographer and license are shown under the large car photos (on a repair order, a car&rsquo;s file and the customer approval page) and on the smaller photos on the job board and a customer&rsquo;s garage. Each credit links to the photo&rsquo;s own page on Wikimedia Commons, with its full author, license and history. The photos show the model, not the customer&rsquo;s own car.</p>
        <p className="mt-3 text-ink-2">If the shop uses studio photos from <a href="https://www.imagin.studio" className="link" target="_blank" rel="noopener noreferrer">imagin.studio</a> instead, those are licensed to the shop by imagin.studio.</p>
      </section>

      <section className="mt-10">
        <h2 className="text-[1.75rem]">Screens</h2>
        <p className="mt-2 text-ink-2">Screens of the product show a sample shop with made-up customers.</p>
      </section>
    </main>
  );
}

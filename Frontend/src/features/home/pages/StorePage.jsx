// import {NavLink} from "react-router-dom";



// export default function StorePage()
// {
//     return(
//         <div className="min-h-screen bg-[#0D1420] text-[#f5f5f4]">
//         <main>
//             <h1>Welcome to LensMarket</h1>
//             <header className='grid grid-cols-3 items-center px-8 py-4 border-b border-white '>
//                 <nav className="justify-self-center flex items-center gap-8 text-sm">
//                     <NavLink to="/store">Home</NavLink>
//                     <NavLink to="/camera">Camera</NavLink>
//                     <NavLink to="/wishlist">💓</NavLink>
//                     <NavLink to="/cart">Cart</NavLink> 
//                 </nav>
//                 <div className="justify-self-end flex items-center gap-4 text-sm">
//                      <NavLink to="/sign-in">SIGN IN</NavLink>
//                 </div>
                
//             </header>
//         </main>
//         </div>
//     )
// }


import { NavLink } from "react-router-dom";

const categoryLinks = [
  { to: "/store", label: "Home", end: true },
  { to: "/camera", label: "Camera" },
  { to: "/lenses", label: "Precision lenses" },
  { to: "/accessories", label: "Accessories" },
  { to: "/pre-owned", label: "Pre-owned" },
];

const tiles = [
  { no: "01 / The core", title: "Camera Bodies", text: "Find the camera that feels like an extension of your eye.", to: "/camera" },
  { no: "02 / The detail", title: "Precision Lenses", text: "Explore focal lengths, perspectives and the details in between.", to: "/lenses" },
  { no: "03 / The second life", title: "Pre-owned Finds", text: "Discover well-loved gear ready for its next chapter.", to: "/pre-owned" },
];

const chips = ["All equipment", "Camera bodies", "Lenses", "Brand new", "Pre-owned", "Full-frame"];

const panel = "rounded-2xl border border-white/10 bg-gradient-to-br from-[#14213a] to-[#0f1828]";
const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300";

export default function StorePage() {
  return (
    <div className="min-h-screen bg-[#0D1420] text-[#f5f5f4]">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0D1420]/90 backdrop-blur">
        <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-4 px-6 py-4 md:gap-8">
          <NavLink to="/store" className={`flex items-center gap-3 ${focusRing}`}>
            <span className="grid h-9 w-9 place-items-center rounded-lg border border-sky-400/60 text-sm font-semibold text-sky-300">
              L
            </span>
            <span className="hidden text-sm font-semibold tracking-[0.15em] sm:block">LENS MARKET</span>
          </NavLink>

          <label className="relative mx-auto block w-full max-w-xl">
            <span className="sr-only">Search</span>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              placeholder="Search cameras, lenses and accessories"
              className="w-full rounded-lg border border-white/10 bg-white/5 py-2.5 pl-11 pr-4 text-sm placeholder:text-white/40 focus:border-sky-400/60 focus:outline-none"
            />
          </label>

          <div className="flex items-center gap-4 text-sm md:gap-6">
            <NavLink to="/login" className={`rounded-lg border border-white/20 px-4 py-2 font-medium tracking-wide transition hover:border-sky-300/60 hover:bg-white/5 ${focusRing}`}>
              SIGN IN
            </NavLink>
            <NavLink to="/wishlist" aria-label="Wishlist" className={`hidden text-white/70 transition hover:text-white sm:block ${focusRing}`}>
              💓
            </NavLink>
            <NavLink to="/cart" className={`rounded-lg bg-[#3b72b5] px-4 py-2 font-semibold transition hover:bg-[#4a82c6] ${focusRing}`}>
              Cart · 0
            </NavLink>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl items-center gap-8 overflow-x-auto border-t border-white/5 px-6 py-3 text-sm">
          {categoryLinks.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `whitespace-nowrap transition ${focusRing} ${isActive ? "text-white" : "text-white/60 hover:text-white"}`
              }
            >
              {label}
            </NavLink>
          ))}
          <NavLink to="/offers" className="whitespace-nowrap text-sky-400 hover:text-sky-300">
            Offers
          </NavLink>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-6 pb-20">
        <section className="grid items-center gap-8 py-12 lg:grid-cols-2 lg:py-16">
          <div>
            <p className="mb-5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-400">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              The art of seeing
            </p>
            <h1 className="text-4xl font-light leading-tight tracking-tight md:text-6xl">
              Find your next
              <span className="block text-sky-300/90">point of view.</span>
            </h1>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-white/65 md:text-base">
              The right gear changes what you can create. Explore cameras, precision lenses and carefully selected
              pre-owned equipment for wherever your curiosity takes you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <NavLink to="/camera" className={`rounded-lg bg-[#3b72b5] px-6 py-3 text-sm font-semibold transition hover:bg-[#4a82c6] ${focusRing}`}>
                Explore the collection ↗
              </NavLink>
              <NavLink to="/pre-owned" className={`rounded-lg border border-white/20 px-6 py-3 text-sm font-medium text-white/80 transition hover:border-sky-300/60 hover:text-white ${focusRing}`}>
                Discover pre-owned
              </NavLink>
            </div>
          </div>


          <div className={`${panel} relative aspect-[4/3] overflow-hidden`}>
            <div className="absolute -right-24 top-1/2 h-[120%] w-[70%] -translate-y-1/2 rounded-full border border-white/5" />
            <div className="absolute -right-12 top-1/2 h-[90%] w-[52%] -translate-y-1/2 rounded-full border border-white/10" />
            <div className="absolute inset-0 grid place-items-center">

            </div>
            <span className="absolute right-5 top-4 font-mono text-[10px] tracking-widest text-white/50">LM / 001</span>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D1420]/90 to-transparent p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-sky-400">Explore your perspective</p>
              <p className="mt-1 text-xl font-semibold">Made for the frame ahead.</p>
            </div>
          </div>
        </section>

    
        <section aria-labelledby="start-exploring">
          <p id="start-exploring" className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">
            Start exploring
          </p>
          <h2 className="mt-2 text-2xl font-medium md:text-3xl">Choose your next piece of the kit.</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {tiles.map((t) => (
              <NavLink
                key={t.title}
                to={t.to}
                className={`${panel} group flex min-h-40 flex-col justify-between p-6 transition hover:border-sky-400/40 ${focusRing}`}
              >
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-sky-400">{t.no}</p>
                  <h3 className="mt-3 text-lg font-semibold">{t.title}</h3>
                  <p className="mt-1 text-sm text-white/55">{t.text}</p>
                </div>
                <span className="mt-6 flex items-center justify-between text-xs font-medium uppercase tracking-widest text-white/70">
                  Explore
                  <span className="grid h-7 w-7 place-items-center rounded-full border border-white/20 transition group-hover:border-sky-300 group-hover:text-sky-300">
                    ↗
                  </span>
                </span>
              </NavLink>
            ))}
          </div>
        </section>

        <section className={`${panel} mt-10 grid items-center gap-6 p-8 md:grid-cols-[1.2fr_1fr] md:p-10`}>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-400">The considered collection</p>
            <h2 className="mt-3 text-2xl font-semibold md:text-3xl">Pre-owned. Personally inspected.</h2>
            <p className="mt-3 max-w-md text-sm text-white/60">
              Explore carefully graded equipment with condition notes and inspection details made clear before you buy.
            </p>
            <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-white/60">
              <div><dt className="inline font-semibold text-white">Excellent</dt> <dd className="inline">condition</dd></div>
              <div><dt className="inline font-semibold text-white">9.0 / 10</dt> <dd className="inline">sample optical grade</dd></div>
              <div><dt className="inline font-semibold text-white">Verified</dt> <dd className="inline">shutter count</dd></div>
            </dl>
          </div>
          <div className="hidden h-full min-h-32 rounded-xl bg-[radial-gradient(ellipse_at_center,rgba(59,114,181,0.35),transparent_70%)] md:block" />
        </section>

        <section className="mt-14">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold">Explore the collection</h2>
              <p className="mt-1 text-sm text-white/55">Camera bodies and precision lenses, selected for every kind of work.</p>
            </div>
            <NavLink to="/camera" className="hidden whitespace-nowrap text-sm text-sky-400 hover:text-sky-300 sm:block">
              View all products →
            </NavLink>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {chips.map((c, i) => (
              <button
                key={c}
                type="button"
                className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-medium transition ${focusRing} ${
                  i === 0
                    ? "border-transparent bg-[#3b72b5] text-white"
                    : "border-white/15 text-white/70 hover:border-sky-300/50 hover:text-white"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#0a101b]">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-semibold">LensMarket</p>
            <p className="mt-2 max-w-[16rem] text-xs leading-relaxed text-white/50">
              Precision optical equipment marketplace for cinematographers, photographers and collectors.
            </p>
          </div>
          <FooterCol title="Inventory" items={["Prime Lenses", "Anamorphic", "Medium Format", "Vintage Glass"]} />
          <FooterCol title="Support" items={["Authentication", "Shipping & Insurance", "Return Policy", "Contact Concierge"]} />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/50">Secure vault</p>
            <p className="mt-3 text-xs leading-relaxed text-white/50">All items undergo 42-point optical bench inspection prior to dispatch.</p>
            <p className="mt-2 text-xs text-emerald-400">● Fully insured worldwide</p>
          </div>
        </div>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 border-t border-white/5 px-6 py-5 text-xs text-white/40">
          <span>© {new Date().getFullYear()} LensMarket Inc. All rights reserved.</span>
          <span className="flex gap-6">
            <a href="#" className="hover:text-white">Privacy Policy</a>
            <a href="#" className="hover:text-white">Terms of Service</a>
          </span>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, items }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/50">{title}</p>
      <ul className="mt-3 space-y-2 text-xs text-white/60">
        {items.map((i) => (
          <li key={i}>
            <a href="#" className="hover:text-white">{i}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

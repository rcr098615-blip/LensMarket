import {useNavigate} from 'react-router-dom';
import {useState,useEffect} from 'react';
import { apiUrl } from "../../../config/api";

export default function IntroPage()
{
    const [imageUrl, setImageUrl] = useState(null);

    useEffect(() => {
        async function fetchIntro()
    {
        try
        {
            const response = await fetch(apiUrl("/api/public/intro-asset/"));

            if(!response.ok)
            {
                throw new Error(`HTTP Error! Status: ${response.status}`);
            }
            const data = await response.json();
            
            if(data?.image_url)
            {
                setImageUrl(data.image_url);
            }
            else
            {
            throw new Error(`Unknown Error occured!`);
            }
        }
        catch(error)
        {
            console.error("Fetch failed:",error.message);
        } 

    }
    
    fetchIntro()
    
    },[])
    const navigate = useNavigate();
    const handleNavigation = () => {
        navigate("/store");
    };
    const  handleDissect = () => {
        navigate("/dissect");
    };
 return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(ellipse_at_center,#0a2a5c_0%,#04122e_45%,#020a1c_100%)] text-white">
      {imageUrl && (<img src={imageUrl} alt="A camera with blue body and black lens floating in midair in a starry galaxy background" className="absolute inset-0 h-full w-full object-cover"/>)}
      <div className="absolute inset-0 z-10 bg-black/20" />

      <div className="relative z-20 flex min-h-screen flex-col">
        <header className="flex items-center justify-between gap-4 px-6 py-6 md:px-14">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_2px_rgba(56,189,248,0.7)]" />
            <h4 className="text-sm font-semibold tracking-wide">LENS MARKET</h4>
          </div>

          <h5 className="hidden font-mono text-[11px] tracking-[0.15em] text-sky-300/70 md:block">
            OPTICAL SHOWROOM V2.4
          </h5>

          <button type="button" onClick={handleNavigation} className="flex items-center gap-3 rounded-full border border-sky-400/30 bg-white/5 px-7 py-3 font-mono text-[11px] tracking-[0.12em] text-white/90 backdrop-blur transition hover:border-sky-300/60 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300">SKIP INTRO
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </header>

        
        <main className="relative flex flex-1 items-center px-6 pb-24 md:px-14">
    
          <div className="flex max-w-sm flex-col gap-4 border-l border-sky-500/60 pl-4">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.15em] text-sky-400">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              THE ART OF SEEING
            </div>

            <h1 className="text-4xl font-light leading-tight tracking-tight md:text-[44px]">
              <span className="block text-white">See differently.</span>
              <span className="block text-sky-300/80">Capture everything.</span>
            </h1>

            <p className="max-w-[16rem] text-sm leading-relaxed text-white/70">
              The right equipment makes every perspective possible.
            </p>
          </div>

          <button
           onClick={handleDissect}
            type="button"
            className="absolute right-6 top-1/2 hidden -translate-y-1/2 items-center gap-6 rounded-full border border-sky-400/40 bg-sky-950/40 py-4 pl-5 pr-12 font-mono text-[11px] tracking-[0.12em] text-white/90 backdrop-blur transition hover:border-sky-300/70 hover:bg-sky-900/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 md:flex md:right-[10%]"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-sky-300" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
              <path d="M12 2l9 5v10l-9 5-9-5V7l9-5z" />
              <path d="M3 7l9 5 9-5M12 12v10" />
            </svg>
            DISSECT VIEW
          </button>


          <button
            type="button"
            onClick={handleNavigation}
            className="absolute bottom-10 left-1/2 flex -translate-x-1/2 items-center gap-3 border border-white/80 bg-slate-950/60 px-7 py-3 font-mono text-[11px] font-medium tracking-[0.1em] text-white outline outline-1 outline-offset-4 outline-white/40 transition hover:bg-sky-950/70 focus-visible:outline-sky-300"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-sky-300" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12h16M14 6l6 6-6 6" />
            </svg>
            ENTER LENSMARKET
          </button>
        </main>

        <footer className="mx-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 py-5 font-mono text-[10px] tracking-wider text-sky-200/50 md:mx-14">
          <nav className="flex flex-wrap items-center gap-6">
            <a href="#" className="hover:text-sky-200">CUSTOMER SUPPORT</a>
            <span className="text-white/20">/</span>
            <a href="#" className="hover:text-sky-200">CONTACT</a>
            <span className="text-white/20">/</span>
            <span>CONCIERGE DESK: 1-800-LENS-MKT</span>
          </nav>
          <div className="flex items-center gap-6">
            <span className="text-white/70">LensMarket™</span>
            <span>All Rights Reserved</span>
          </div>
        </footer>
      </div>
    </div>
  );
}



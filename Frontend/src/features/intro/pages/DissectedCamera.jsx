import {useNavigate} from 'react-router-dom';
import {useState,useEffect} from 'react';
import { apiUrl } from "../../../config/api";

export default function Dissected_Page()
{
    const [imageUrl, setImageUrl] = useState(null);
    const navigate = useNavigate();
    useEffect(() => {
        async function fetchDissected()
    {
        try
        {
            const response = await fetch(apiUrl("/api/public/dissect-camera/"));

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
    
    fetchDissected()
    
    },[])
    
    const handleBack = () => {
        navigate(-1)
    }
 return (
    <div className="relative min-h-screen overflow-hidden bg-[#dcdfe2] bg-[conic-gradient(#d3d7db_25%,transparent_0_50%,#d3d7db_0_75%,transparent_0)] bg-[length:40px_40px]">
      {imageUrl && (<>
      <img src={imageUrl} alt="Flat-lay exploded view of a blue Panasonic Lumix mirrorless camera body and 50mm lens components." className="absolute inset-0 z-10 h-full w-full object-contain"/>
        </>
      )}

      <button type="button" onClick={handleBack} className="absolute left-6 top-6 z-20 rounded-full bg-white/70 px-5 py-2 text-sm font-medium text-slate-900 shadow backdrop-blur transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900">Back</button>
    </div>

 );
}



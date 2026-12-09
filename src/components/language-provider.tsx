"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { translate, type Language } from "@/lib/i18n";
type LanguageContextValue={language:Language;setLanguage:(language:Language)=>void;t:(key:string)=>string};
const LanguageContext=createContext<LanguageContextValue>({language:"en",setLanguage:()=>{},t:key=>translate(key,"en")});
export function LanguageProvider({children}:{children:React.ReactNode}){
 const [language,setLanguage]=useState<Language>("en");
 useEffect(()=>{const saved=window.localStorage.getItem("rms-language");if(saved==="sw"||saved==="en")setLanguage(saved);},[]);
 useEffect(()=>{window.localStorage.setItem("rms-language",language);document.documentElement.lang=language;},[language]);
 return <LanguageContext.Provider value={{language,setLanguage,t:key=>translate(key,language)}}>{children}</LanguageContext.Provider>;
}
export function useLanguage(){return useContext(LanguageContext);}
export function LanguageToggle(){const {language,setLanguage}=useLanguage();return <button type="button" className="logout-button" onClick={()=>setLanguage(language==="en"?"sw":"en")} aria-label="Change language">{language==="en"?"Kiswahili":"English"}</button>;}

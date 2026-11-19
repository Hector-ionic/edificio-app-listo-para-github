"use client"
import { useEffect } from "react"
import { useSession } from "next-auth/react"
import { useToast } from "@/hooks/use-toast"
export function NotificationProvider({children}:{children:React.ReactNode}){
 const {toast}=useToast(),{data:session,status}=useSession()
 useEffect(()=>{
  if(status!=="authenticated")return
  let cancelled=false,last:string|null=null,initialized=false
  async function check(){
   try{
    const response=await fetch("/api/notificaciones")
    if(!response.ok||cancelled)return
    const data=await response.json()
    if(cancelled)return
    const latest=data.items?.[0]
    if(initialized&&latest&&latest.id!==last)toast({title:latest.titulo,description:latest.contenido})
    last=latest?.id??null;initialized=true
   }catch{}
  }
  void check();const timer=setInterval(()=>void check(),30000)
  return()=>{cancelled=true;clearInterval(timer)}
 },[status,session?.user.id,toast])
 return <>{children}</>
}

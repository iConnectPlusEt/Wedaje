import { NextResponse } from "next/server";
import { AREAS } from "@/lib/constants";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const CENTERS: Record<string, { lat: number; lng: number }> = {
  Bole:{lat:8.995,lng:38.789}, Kazanchis:{lat:9.0143,lng:38.7669}, Piassa:{lat:9.0337,lng:38.7548}, Sarbet:{lat:8.997,lng:38.759},
  CMC:{lat:9.016,lng:38.812}, Megenagna:{lat:9.0199,lng:38.801}, "Arat Kilo":{lat:9.0329,lng:38.7634}, "Old Airport":{lat:9.0036,lng:38.7261},
};

export async function GET() {
  const places = await db.venue.findMany({ where: { checked: true, lat: { not: null }, lng: { not: null } }, select: { area: true, lat: true, lng: true } });
  const sums = new Map<string,{lat:number;lng:number;n:number}>();
  for(const p of places){if(p.lat==null||p.lng==null)continue;const area=AREAS.find(x=>x.toLowerCase()===p.area.trim().toLowerCase());if(!area)continue;const v=sums.get(area)??{lat:0,lng:0,n:0};v.lat+=p.lat;v.lng+=p.lng;v.n++;sums.set(area,v);}
  return NextResponse.json({areas:AREAS.map(name=>{const v=sums.get(name);return v?{name,lat:v.lat/v.n,lng:v.lng/v.n}:{name,...CENTERS[name]};})},{headers:{"Cache-Control":"public, max-age=300"}});
}

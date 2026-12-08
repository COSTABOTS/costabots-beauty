import type { PublicService } from "./types";
const item=(id:string,name:string,description:string,durationMinutes:number,price:number):PublicService=>({id,name,description,durationMinutes,price,currency:"EUR"});
export const premiumProfiles={
 barber:{name:"Bruma Barber Club",label:"Barbería",eyebrow:"Barbería contemporánea",title:"Un buen corte cambia el día.",description:"Corte, barba y un momento para ti.",mark:"B",tone:"#78532E",sheet:0,tagline:"Corte & barba",
 services:[item("demo-corte","Corte a tijera","Diseño a medida, lavado y acabado.",35,22),item("demo-combo","Corte y barba","Corte personalizado y definición de barba.",50,34),item("demo-barba","Ritual de barba","Toalla caliente, perfilado y acabado hidratante.",25,18),item("demo-consulta","Consulta de estilo","Hablamos de tu pelo y de lo que buscas antes de decidir.",15,12)]},
 salon:{name:"Linde Estudio",label:"Peluquería",eyebrow:"Estudio de peluquería",title:"Tu pelo, a tu manera.",description:"Corte, color y peinado con atención personal.",mark:"L",tone:"#3B6854",sheet:1,tagline:"Corte & color",
 services:[item("demo-corte","Corte y peinado","Consulta breve, lavado y peinado para tu textura.",45,38),item("demo-color","Color de raíz","Tono personalizado y acabado suave.",90,72),item("demo-lavado","Lavado y peinado","Movimiento natural o acabado pulido.",35,28),item("demo-diagnostico","Consulta de color","Valoración previa para los cambios de tono.",20,18)]},
 nails:{name:"Seda Nail Atelier",label:"Uñas y belleza",eyebrow:"Estudio de uñas y belleza",title:"Un rato para cuidarte.",description:"Manicura y cuidado de manos, sin prisas.",mark:"S",tone:"#8B4F72",sheet:2,tagline:"Manicura & cuidado",
 services:[item("demo-manicura","Manicura clásica","Lima, cutículas y esmalte a elección.",35,22),item("demo-semi","Semipermanente","Preparación y color con brillo duradero.",50,32),item("demo-spa","Cuidado de manos","Exfoliación suave, masaje e hidratación.",30,26),item("demo-retirada","Retirada y cuidado","Retirada cuidadosa y acabado nutritivo.",25,15)]}
} as const;
export type PremiumProfileId=keyof typeof premiumProfiles;
export function isPremiumProfile(value:unknown):value is PremiumProfileId{return typeof value==="string"&&Object.prototype.hasOwnProperty.call(premiumProfiles,value);}

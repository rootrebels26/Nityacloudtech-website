import WorkshopCard from "./WorkshopCard";
import { workshops } from "../data/workshopData";

export default function WorkshopList() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {workshops.map((workshop) => (
        <WorkshopCard key={workshop.slug} workshop={workshop} />
      ))}
    </div>
  );
}
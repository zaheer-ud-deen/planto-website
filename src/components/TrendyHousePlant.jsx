import { useState } from "react";
// import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import calatheaImage from "../assets/hero.png";
import Rose from "../assets/Rose.png";
import Gold from "../assets/Gold.png";

const plants = [
  {
    label: "Trendy House Plant",
    name: "Calathea Plant",
    image: calatheaImage,
  },
  {
    label: "Premium Plant",
    name: "Rose Plant",
    image: Rose,
  },
  {
    label: "Luxury Plant",
    name: "Gold Plant",
    image: Gold,
  },
];

const TrendyHousePlant = () => {
  const [currentSlide, setCurrentSlide] = useState(0);

  // const handlePrev = () => {
  //   setCurrentSlide((prev) => (prev - 1 + plants.length) % plants.length);
  // };

  const handleNext = () => {
    setCurrentSlide((prev) => (prev + 1) % plants.length);
  };

  const goToSlide = (index) => {
    setCurrentSlide(index);
  };

  const current = plants[currentSlide];

  return (
    <aside className="rounded-[64px] border border-white/25 bg-white/[0.06] px-17 pb-6 pt-1 text-white shadow-2xl shadow-black/25 backdrop-blur-sm lg:mt-8 mx-[40px] relative">
      <img
        src={current.image}
        alt={current.name}
        className="mx-auto -mt-36 h-80 w-48 object-contain"
      />

      <div className="-mt-9">
        <p className="text-sm text-white/75 ">{current.label}</p>
        <div className="mt-3 flex items-center justify-between gap-5">
          <h2 className="text-2xl font-medium text-white">
            {current.name}
          </h2>
          <button
            onClick={handleNext}
            aria-label="Next plant"
            className="text-2xl text-white/80 hover:text-white transition"
          >
            ›
          </button>
        </div>
        <button
          type="button"
          className="mt-3 rounded-lg border border-white/50 px-6 py-2 text-sm font-medium text-white transition hover:border-green-500 hover:bg-green-700 cursor-pointer"
        >
          Buy Now
        </button>
      </div>

      {/* Pagination Dots */}
      <div className="flex justify-center gap-2 mt-4">
        {plants.map((_, index) => (
          <button
            key={index}
            onClick={() => goToSlide(index)}
            className={`transition ${
              index === currentSlide
                ? "h-2 w-6 rounded-full bg-white/80"
                : "h-2 w-2 rounded-full bg-white/30 hover:bg-white/50"
            }`}
            aria-label={`Go to plant ${index + 1}`}
          />
        ))}
      </div>
    </aside>
  );
};

export default TrendyHousePlant;

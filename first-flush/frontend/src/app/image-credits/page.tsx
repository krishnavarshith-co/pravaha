import Link from "next/link";

export default function ImageCredits() {
  const images = [
    ["The Taj Mahal Hotel and its reflection", "Debjyotiarr", "The_Taj_Mahal_Hotel_and_its_reflection.jpg", "3.0"],
    ["Rain swept Getaway of India", "Bluemontains2012oz", "Rain_swept_Getaway_of_India.jpg", "4.0"],
    ["Raining at marine Drive", "Roshan Amit Singh", "Raining_at_marine_Drive.jpg", "4.0"],
    ["Marine Drive and Malabar Hill View at Monsoon Time", "Feroze Ahmad 2", "Marine_Drive_and_Malabar_Hill_View_at_Monsoon_Time.jpg", "4.0"],
  ];
  return <main className="max-w-3xl mx-auto p-6 md:p-12 space-y-8"><Link href="/" className="text-sea-glass">First Flush</Link><h1 className="text-3xl font-semibold">Photography & attribution</h1><p className="text-muted-silver">These photographs provide environmental context. They do not document First Flush field operations, a pilot deployment, or verified recovery. Images are resized, cropped for layouts, and displayed with a color overlay. Adapted images remain available under their respective ShareAlike licenses.</p>{images.map(([title, author, file, version]) => <article key={file} className="glass-panel p-6 space-y-2"><h2 className="text-lg font-medium">{title}</h2><p>Photograph by {author}.</p><div className="flex flex-wrap gap-5 text-sea-glass"><a href={`https://commons.wikimedia.org/wiki/File:${file}`}>Original & attribution</a><a href={`https://creativecommons.org/licenses/by-sa/${version}/`}>CC BY-SA {version}</a></div></article>)}</main>;
}

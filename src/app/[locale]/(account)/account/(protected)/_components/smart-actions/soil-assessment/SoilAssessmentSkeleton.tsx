/** Loading state shaped like a question: progress, steps, heading and cards. */
export default function SoilAssessmentSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse space-y-4">
      <div className="h-2 rounded-full bg-gray-200 dark:bg-gray-700" />
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }, (_, index) => (
          <div
            key={index}
            className="h-11 rounded-full bg-gray-100 dark:bg-gray-800"
          />
        ))}
      </div>
      <div className="h-7 w-1/2 rounded-lg bg-gray-200 dark:bg-gray-700" />
      <div className="h-14 rounded-2xl bg-gray-100 dark:bg-gray-800" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="h-36 rounded-2xl bg-gray-100 dark:bg-gray-800"
          />
        ))}
      </div>
    </div>
  );
}

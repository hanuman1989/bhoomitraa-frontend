/** Loading state shaped like the picker: question, six tiles and the info box. */
export default function SowingMethodSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse space-y-4">
      <div className="space-y-2">
        <div className="h-7 w-2/3 rounded-lg bg-gray-200 sm:w-1/2 dark:bg-gray-700" />
        <div className="h-5 w-1/2 rounded-lg bg-gray-100 sm:w-1/3 dark:bg-gray-800" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-44 rounded-2xl bg-gray-100 dark:bg-gray-800"
          />
        ))}
      </div>
      <div className="h-24 rounded-2xl bg-gray-100 dark:bg-gray-800" />
    </div>
  );
}

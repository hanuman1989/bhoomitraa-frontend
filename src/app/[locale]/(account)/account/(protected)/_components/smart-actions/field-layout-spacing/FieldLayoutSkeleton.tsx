/** Loading state shaped like the planner: method bar, question, three cards and two panels. */
export default function FieldLayoutSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse space-y-4">
      <div className="h-11 rounded-xl bg-gray-100 dark:bg-gray-800" />
      <div className="h-7 w-2/3 rounded-lg bg-gray-200 sm:w-1/2 dark:bg-gray-700" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="h-24 rounded-2xl bg-gray-100 sm:h-64 dark:bg-gray-800"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-64 rounded-2xl bg-gray-100 dark:bg-gray-800" />
        <div className="h-64 rounded-2xl bg-gray-100 dark:bg-gray-800" />
      </div>
    </div>
  );
}

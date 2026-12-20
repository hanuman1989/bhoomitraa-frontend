import type { SoilReportTodoItem } from "@/types/account/soilReport";

/** The API's steps, numbered, each with its title and subtitle. */
export default function ReportTodo({ todo }: { todo: SoilReportTodoItem[] }) {
  return (
    <ol className="space-y-2">
      {todo.map((item, index) => (
        <li
          key={`${item.code}-${index}`}
          className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700"
        >
          <span
            aria-hidden="true"
            className="bg-success-700 flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
          >
            {index + 1}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-950 dark:text-white">
              {item.title}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {item.subtitle}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

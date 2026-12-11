/* eslint-disable react/prop-types */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";

/**
 * Shared searchable dropdown selector for trainees, years, and syllabus modules
 * across Progress Cards, Leave Records, and Job Evaluation.
 */
const SearchableSelectDropdown = memo(function SearchableSelectDropdown({
  label,
  items = [],
  selectedItem = null,
  getKey,
  getLabel,
  getSearchText,
  getBadge,
  placeholder = "Select option",
  searchPlaceholder = "Search...",
  searchThreshold = 8,
  onSelect,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const text = getSearchText
        ? getSearchText(item)
        : getLabel(item);
      return String(text || "").toLowerCase().includes(q);
    });
  }, [items, query, getLabel, getSearchText]);

  const selectedKey = selectedItem ? getKey(selectedItem) : null;

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {label}
        </label>
      )}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex justify-between items-center px-4 py-2 bg-white border border-gray-300 rounded-md shadow-xs hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-white dark:hover:bg-gray-700"
      >
        <span className="text-gray-700 dark:text-white truncate">
          {selectedItem ? getLabel(selectedItem) : placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-gray-500 dark:text-gray-400 shrink-0 ml-2" />
      </button>

      {isOpen && (
        <div className="absolute w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg z-20 dark:bg-gray-800 dark:border-gray-700 dark:text-white overflow-hidden">
          {items.length > searchThreshold && (
            <div className="p-2 border-b border-gray-200 dark:border-gray-700 flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full text-xs bg-transparent focus:outline-none text-gray-700 dark:text-white"
                autoFocus
              />
            </div>
          )}
          <div className="max-h-60 overflow-y-auto modal-scrollbar">
            {filteredItems.length === 0 ? (
              <div className="px-4 py-2 text-xs text-gray-500">No matches</div>
            ) : (
              filteredItems.map((item, idx) => {
                const key = getKey(item, idx);
                const isSelected = selectedKey !== null && key === selectedKey;
                const badge = getBadge ? getBadge(item) : null;
                return (
                  <div
                    key={key}
                    className={`px-4 py-2 hover:bg-gray-100 cursor-pointer dark:hover:bg-gray-700 text-sm flex items-center justify-between gap-2 ${
                      isSelected
                        ? "bg-blue-50 dark:bg-blue-950/40 font-semibold text-blue-700 dark:text-blue-300"
                        : "dark:text-white"
                    }`}
                    onClick={() => {
                      onSelect(item);
                      setIsOpen(false);
                      setQuery("");
                    }}
                  >
                    <span className="truncate">{getLabel(item)}</span>
                    {badge && (
                      <span className="text-[11px] text-gray-400 shrink-0">
                        {badge}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
});

export default SearchableSelectDropdown;

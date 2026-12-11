/* eslint-disable react/prop-types */
import { memo } from "react";

const META_FIELDS = [
  { key: "nsqfLevel", label: "NSQF Level", placeholder: "e.g. 4" },
  { key: "sectorName", label: "Name of the Sector", placeholder: "e.g. Electronics & Hardware" },
  { key: "semester", label: "Semester / Year", placeholder: "e.g. I Year (Sem I & II)" },
  { key: "duration", label: "Duration", placeholder: "e.g. 2 Years" },
  { key: "motherName", label: "Mother's Name", placeholder: "Mother's full name" },
  { key: "religion", label: "Religion", placeholder: "e.g. Hindu" },
  { key: "category", label: "Category", placeholder: "e.g. General / OBC / SC / ST" },
  { key: "qualification", label: "Educational Qualification", placeholder: "e.g. 10th Pass (SSC)" },
  { key: "aadharNo", label: "Aadhar No.", placeholder: "1234 5678 9012" },
];

const EditMetaTab = memo(function EditMetaTab({ metaForm, onChangeField }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {META_FIELDS.map((field) => (
        <div key={field.key} className="space-y-1">
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
            {field.label}
          </label>
          <input
            type="text"
            value={metaForm[field.key] || ""}
            onChange={(e) => onChangeField(field.key, e.target.value)}
            placeholder={field.placeholder}
            className="w-full px-3 py-2 text-xs rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          />
        </div>
      ))}
    </div>
  );
});

export default EditMetaTab;

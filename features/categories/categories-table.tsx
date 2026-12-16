"use client";

import { useMemo, useState, useTransition } from "react";
import { EyeIcon, EyeOffIcon, MoreHorizontalIcon, PencilIcon, SearchIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { ChoiceSelect } from "@/components/choice-select";
import { transactionTypes, type TransactionType } from "@/lib/domain";
import { setCategoryActive } from "./category.actions";
import { isFixed, isGroup, treeOrder, type Category } from "./category.rules";
import { CategoryIcon } from "./category-icon";
import { Flag, FoldButton, SortHead, activeError, type CategoriesText, type SortKey, useFold } from "./categories-parts";

/** The computer: search, type filter, a sortable table, a ⋯ menu per row. */
export function CategoryTable({
  categories,
  used,
  text,
  inactiveSwitch,
  onOpen,
}: {
  categories: Category[];
  used: (c: Category) => number;
  text: CategoriesText;
  inactiveSwitch: React.ReactNode;
  onOpen: (c: Category) => void;
}) {
  const { t, common, types, errors } = text;
  const byId = useMemo(() => new Map(categories.map((c) => [c.appId, c])), [categories]);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<TransactionType | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "type", dir: "asc" });
  const [pending, startTransition] = useTransition();
  const fold = useFold(categories);
  // folding means something in the type order, with no search: there a child sits under its group
  const folds = sort.key === "type" && search.trim() === "";

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const order = (c: Category) => transactionTypes.indexOf(c.type);
    const sign = sort.dir === "asc" ? 1 : -1;
    const found = categories.filter(
      (c) =>
        (type === null || c.type === type) &&
        (needle === "" ||
          c.name.toLowerCase().includes(needle) ||
          c.remarks.toLowerCase().includes(needle) ||
          c.keywords.some((k) => k.includes(needle))),
    );
    // by type: each group followed by its children
    if (sort.key === "type") {
      const types = sort.dir === "asc" ? transactionTypes : transactionTypes.toReversed();
      return types.flatMap((t) => treeOrder(found.filter((c) => c.type === t)));
    }
    return found
      .sort((a, b) => {
        const byName = a.name.localeCompare(b.name);
        if (sort.key === "name") return sign * byName;
        if (sort.key === "used") return sign * (used(a) - used(b)) || byName;
        return sign * (order(a) - order(b)) || byName;
      });
  }, [categories, search, type, sort, used]);

  function onSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "used" ? "desc" : "asc" }));
  }

  function setActive(category: Category, active: boolean) {
    startTransition(async () => {
      const result = await setCategoryActive(category.appId, active);
      toast.add(
        result.ok
          ? { title: common.saved, type: "success" }
          : { title: activeError(result.error.details?.fields, text) ?? errors[result.error.code] ?? errors.STORAGE, type: "error" },
      );
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className="pl-9"
          />
        </div>
        <ChoiceSelect
          id="category-type-filter"
          aria-label={t.type}
          value={type}
          onValueChange={setType}
          className="w-44"
          choices={[{ value: null, label: t.allTypes }, ...transactionTypes.map((value) => ({ value, label: types[value] }))]}
        />
        {inactiveSwitch}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border px-4 py-6 text-sm text-muted-foreground">{t.noMatch}</p>
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <SortHead id="name" label={t.name} sort={sort} onSort={onSort} />
                <SortHead id="type" label={t.type} sort={sort} onSort={onSort} />
                <TableHead className="hidden xl:table-cell">{t.keywords}</TableHead>
                <TableHead className="text-center">{t.inReportsShort}</TableHead>
                <TableHead className="text-center">{t.inWealthShort}</TableHead>
                <SortHead id="used" label={t.used} sort={sort} onSort={onSort} className="text-right" />
                <TableHead className="w-10">
                  <span className="sr-only">{t.actions}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.filter((category) => !folds || !fold.hidden(category)).map((category) => {
                const fixed = isFixed(category.name);
                const count = used(category);
                const parent = category.parentAppId ? byId.get(category.parentAppId) : undefined;
                // in the type order a child sits under its group, indented; sorted otherwise, it names the group
                const nested = parent !== undefined && sort.key === "type";
                return (
                  <TableRow key={category.appId} className="cursor-pointer" onClick={() => onOpen(category)}>
                    <TableCell className={cn("max-w-96 whitespace-normal", nested && "pl-14")}>
                      <span className="flex flex-wrap items-center gap-2">
                        {folds && isGroup(category, categories) && <FoldButton fold={fold} category={category} text={text} className="-my-2 -ml-2" />}
                        <CategoryIcon category={category} />
                        <span className={cn("font-medium", !category.active && "text-muted-foreground")}>{category.name}</span>
                        {parent && !nested && <span className="text-xs text-muted-foreground">{t.inGroup.replace("{name}", parent.name)}</span>}
                        {isGroup(category, categories) && <Badge variant="outline">{t.group}</Badge>}
                        {fixed && <Badge variant="outline">{t.fixed}</Badge>}
                        {!category.active && <Badge variant="secondary">{common.inactive}</Badge>}
                      </span>
                      {category.remarks && (
                        <span className="mt-0.5 line-clamp-1 text-xs text-muted-foreground" title={category.remarks}>
                          {category.remarks}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{types[category.type]}</TableCell>
                    <TableCell className="hidden max-w-64 xl:table-cell">
                      <span className="block truncate text-muted-foreground" title={category.keywords.join(", ")}>
                        {category.keywords.join(", ")}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <Flag on={category.inReports} text={text} />
                    </TableCell>
                    <TableCell className="text-center">
                      <Flag on={category.inWealth} text={text} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{count}</TableCell>
                    <TableCell>
                      <span onClick={(event) => event.stopPropagation()} className="flex justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t.menu.replace("{name}", category.name)}
                                className="-my-1.5"
                                disabled={pending}
                              />
                            }
                          >
                            <MoreHorizontalIcon />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuGroup>
                              <DropdownMenuItem onClick={() => onOpen(category)}>
                                <PencilIcon /> {t.edit}
                              </DropdownMenuItem>
                              {!fixed && (
                                <DropdownMenuItem onClick={() => setActive(category, !category.active)}>
                                  {category.active ? <EyeOffIcon /> : <EyeIcon />}
                                  {category.active ? common.deactivate : common.activate}
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuGroup>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

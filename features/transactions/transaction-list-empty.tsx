"use client";

import { PlusIcon, ReceiptTextIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states";
import type { TransactionsText } from "./transaction-list-parts";
import type { TransactionListState } from "./use-transaction-list";

/** No rows: clear the filters when some are set, else add the first entry. */
export function ListEmpty({ list, text }: { list: TransactionListState; text: TransactionsText }) {
  const { t } = text;
  return (
    <EmptyState
      icon={<ReceiptTextIcon />}
      caption={list.isFiltered ? t.emptyFiltered : t.empty}
      action={
        list.isFiltered ? (
          <Button variant="outline" onClick={list.clearFilters}>
            {t.clearFilters}
          </Button>
        ) : (
          <Button onClick={list.newEntry}>
            <PlusIcon /> {t.add}
          </Button>
        )
      }
    />
  );
}

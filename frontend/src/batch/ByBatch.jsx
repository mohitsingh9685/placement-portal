import { Fragment } from "react";
import useBatch from "./useBatch.js";

// Starts the page afresh for another batch, so no page number or selection carries over.
export default function ByBatch({ children }) {
  return <Fragment key={useBatch().batch}>{children}</Fragment>;
}

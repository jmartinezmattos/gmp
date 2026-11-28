import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

export default function Modal({ children, label, onClose, className = "" }) {
  const ref = useRef();
  useEffect(() => {
    const previous = document.activeElement;
    ref.current.showModal();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={className}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button
        className="close"
        type="button"
        aria-label="Cerrar"
        onClick={onClose}
      >
        <X />
      </button>
      {children}
    </dialog>
  );
}

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { certificates, type Certificate } from "../data/certificates";
import { ArrowUpRight, Award, X } from "lucide-react";

export function Certificates() {
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);

  useEffect(() => {
    if (!selectedCert) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedCert(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedCert]);

  return (
    <section id="certificates" className="py-24 px-4 md:px-8 max-w-6xl mx-auto">
      <div className="mb-16">
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-xs tracking-[0.2em] text-muted mb-4 uppercase"
        >
          Credentials
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="font-instrument text-5xl md:text-6xl mb-6"
        >
          Certificates & <span className="italic text-transparent bg-clip-text bg-accent-gradient">Learning</span>
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="text-muted max-w-xl text-lg font-light"
        >
          Courses, certifications and learning milestones.
        </motion.p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {certificates.map((cert, i) => (
          <motion.div
            key={cert.id}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ delay: i * 0.1 }}
            onClick={() => cert.link && setSelectedCert(cert)}
            className="group p-8 rounded-3xl border border-stroke bg-surface relative overflow-hidden flex flex-col justify-between min-h-[250px] interactive cursor-pointer hover:border-white/20 transition-colors"
          >
            <div className="absolute inset-0 bg-accent-gradient opacity-0 group-hover:opacity-[0.03] transition-opacity duration-500 pointer-events-none" />

            <div>
              <div className="flex items-center gap-3 mb-6 text-muted">
                <Award size={20} />
                <span className="text-xs uppercase tracking-widest">Certificate</span>
              </div>
              <h3 className="text-xl md:text-2xl font-instrument mb-2 pr-8">{cert.title}</h3>
              <p className="text-sm text-muted">Issued by {cert.issuer}</p>
            </div>

            <div className="flex items-center justify-between mt-8 pt-6 border-t border-stroke/50">
              <span className="text-sm font-medium">{cert.date}</span>
              {cert.link && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedCert(cert);
                  }}
                  className="relative z-10 flex items-center gap-1 text-xs uppercase tracking-widest text-muted hover:text-white transition-colors group/link cursor-pointer"
                >
                  View <ArrowUpRight size={14} className="group-hover/link:translate-x-1 group-hover/link:-translate-y-1 transition-transform" />
                </button>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Certificate Lightbox Modal */}
      <AnimatePresence>
        {selectedCert && selectedCert.link && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedCert(null)}
            className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 md:p-8"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl rounded-3xl border border-stroke bg-surface p-4 md:p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h3 className="text-xl md:text-2xl font-instrument text-white">{selectedCert.title}</h3>
                  <p className="text-xs md:text-sm text-muted">
                    Issued by {selectedCert.issuer} • {selectedCert.date}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={selectedCert.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs uppercase tracking-widest px-3 py-2 rounded-full border border-stroke bg-background/70 text-muted hover:text-white hover:border-white/20 transition-colors"
                  >
                    Open Full <ArrowUpRight size={14} />
                  </a>
                  <button
                    type="button"
                    aria-label="Close certificate preview"
                    onClick={() => setSelectedCert(null)}
                    className="p-2 rounded-full border border-stroke bg-background/70 text-muted hover:text-white hover:border-white/20 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border border-stroke bg-background flex items-center justify-center max-h-[75vh]">
                <img
                  src={selectedCert.link}
                  alt={`${selectedCert.title} certificate`}
                  className="max-h-[75vh] w-auto object-contain"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/* eslint-disable */
/**
 * Resume Paginator Utility & Hook
 * Automatically partitions resume sections and items into discrete A4 pages (210mm x 297mm).
 * Prevents text cut-off across page boundaries and handles multi-page preview & PDF export.
 */
import { useMemo } from 'react';
import { sanitizeResumeData } from './sanitizeResume.js';

/**
 * Calculates estimated heights of resume sections and assigns them to discrete pages
 * A4 height = 297mm ≈ 1122.5px at 96 DPI
 * 18mm padding top and bottom = 36mm ≈ 136px
 * Footer area ≈ 30px
 * Printable content height safety threshold ≈ 780px (leaving a generous 80px+ buffer to strictly guarantee ZERO horizontal text clipping).
 */
export function paginateResume(rawResumeData, options = {}) {
  if (!rawResumeData) return [{}];
  const resumeData = sanitizeResumeData(rawResumeData);

  // Accept either a string mode ('auto' | '1_page' | '2_pages') or an options object
  const opts = typeof options === 'string' ? { mode: options } : (options || {});
  const mode = opts.mode || (opts.forceSinglePage ? '1_page' : opts.forceTwoPages ? '2_pages' : 'auto');
  const forceTwoPages = mode === '2_pages' || opts.forceTwoPages === true;
  const forceSinglePage = mode === '1_page' || opts.forceSinglePage === true;

  // Calibrated safety thresholds for 96 DPI A4 (1122.5px height - ~90px modern margins - ~24px footer ≈ 1008px)
  const NATURAL_PAGE_1_MAX = opts.page1Max || 960;
  const PAGE_CONT_MAX = opts.pageContMax || 960;

  const layout = opts.layout || resumeData.preferences?.layout || 'single-column';
  const isSidebarOrTwoCol = layout === 'two-column' || layout === 'sidebar-left' || layout === 'sidebar-right';
  // Accurate chars-per-line for 180mm printable width (~680px) at 10.5px modern sans-serif
  const charsPerLine = isSidebarOrTwoCol ? 62 : 92;

  const personalInfo = resumeData.personalInfo || {};
  const professionalSummary = resumeData.professionalSummary || '';
  const experience = Array.isArray(resumeData.experience) ? resumeData.experience : [];
  const education = Array.isArray(resumeData.education) ? resumeData.education : [];
  const projects = Array.isArray(resumeData.projects) ? resumeData.projects : [];
  const skills = Array.isArray(resumeData.skills) ? resumeData.skills : [];
  const certifications = Array.isArray(resumeData.certifications) ? resumeData.certifications : [];
  const languages = Array.isArray(resumeData.languages) ? resumeData.languages : [];
  const internships = Array.isArray(resumeData.internships) ? resumeData.internships : [];
  const customSections = Array.isArray(resumeData.customSections) ? resumeData.customSections : [];

  // Calibrated height calculators matching real rendered DOM
  const calcHeaderHeight = () => {
    let h = 52; // Name + margins
    if (personalInfo.professionalTitle) h += 22;
    if (personalInfo.email || personalInfo.phone || personalInfo.location || personalInfo.linkedin) h += 26;
    return Math.max(74, h);
  };

  const calcSummaryHeight = () => {
    if (!professionalSummary) return 0;
    const lines = Math.max(1, Math.ceil(professionalSummary.length / charsPerLine));
    return 26 + (lines * 16) + 8;
  };

  const calcJobHeight = (job) => {
    let h = 26; // Title + company + dates
    if (job.responsibilities && job.responsibilities.length > 0) {
      h += job.responsibilities.reduce((acc, r) => acc + Math.max(16, Math.ceil(r.length / charsPerLine) * 16 + 3), 0);
    }
    if (job.achievements && job.achievements.length > 0) {
      h += 20;
    }
    return h + 8;
  };

  const calcEduHeight = (edu) => {
    let h = 30;
    if (edu.cgpa || edu.gpa) h += 16;
    if (edu.description) h += Math.max(16, Math.ceil(edu.description.length / charsPerLine) * 15);
    return h + 8;
  };

  const calcProjHeight = (proj) => {
    let h = 26;
    if (proj.description) h += Math.max(16, Math.ceil(proj.description.length / charsPerLine) * 15);
    if (proj.technologies && proj.technologies.length > 0) h += 20;
    if (proj.highlights && proj.highlights.length > 0) {
      h += proj.highlights.reduce((acc, hl) => acc + Math.max(16, Math.ceil(hl.length / charsPerLine) * 15 + 3), 0);
    }
    return h + 8;
  };

  const calcSkillsHeight = (skillsList) => {
    if (!skillsList || skillsList.length === 0) return 0;
    return 26 + skillsList.reduce((acc, cat) => {
      const textLen = (cat.category || '').length + (cat.items || []).join(', ').length;
      const lines = Math.max(1, Math.ceil(textLen / charsPerLine));
      return acc + (lines * 16) + 4;
    }, 0) + 8;
  };

  const calcCertsHeight = (certs) => {
    if (!certs || certs.length === 0) return 0;
    return 30 + (certs.length * 22) + 8;
  };

  const calcLangsHeight = (langs) => {
    if (!langs || langs.length === 0) return 0;
    return 26 + Math.max(18, Math.ceil(langs.length / 3) * 20) + 8;
  };

  const calcInternshipHeight = (intern) => {
    let h = 26;
    const bullets = intern.responsibilities || intern.bullets || [];
    if (Array.isArray(bullets) && bullets.length > 0) {
      h += bullets.reduce((acc, r) => acc + Math.max(16, Math.ceil(String(r).length / charsPerLine) * 16 + 3), 0);
    }
    return h + 8;
  };

  const calcCustomSectionHeight = (sec) => {
    if (!sec) return 0;
    const secTitle = sec.title || sec.sectionTitle || '';
    const secContent = sec.content || '';
    const secItems = Array.isArray(sec.items) ? sec.items : [];
    if (!secTitle && !secContent && secItems.length === 0) return 0;
    let h = 34;
    if (secContent) {
      const lines = String(secContent)
        .split(/\r?\n/)
        .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
      h += lines * 16 + 8;
    } else {
      for (const it of secItems) {
        h += 22;
        if (it?.description) {
          const lines = String(it.description)
            .split(/\r?\n/)
            .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
          h += lines * 15 + 4;
        }
      }
    }
    return h + 12;
  };

  // Check total document height first
  const headerH = calcHeaderHeight();
  const summaryH = calcSummaryHeight();
  const expH = experience.reduce((acc, j) => acc + calcJobHeight(j), 0) + (experience.length ? 28 : 0);
  const eduH = education.reduce((acc, e) => acc + calcEduHeight(e), 0) + (education.length ? 28 : 0);
  const projH = projects.reduce((acc, p) => acc + calcProjHeight(p), 0) + (projects.length ? 28 : 0);
  const skillsH = calcSkillsHeight(skills);
  const certsH = calcCertsHeight(certifications);
  const langsH = calcLangsHeight(languages);
  const internH = internships.reduce((acc, i) => acc + calcInternshipHeight(i), 0) + (internships.length ? 28 : 0);
  const customH = customSections.reduce((acc, s) => acc + calcCustomSectionHeight(s), 0);

  const totalCalculatedHeight =
    headerH + summaryH + expH + eduH + projH + skillsH + certsH + langsH + internH + customH;

  // Single page fits cleanly and not forced to 2 pages
  if (!forceTwoPages && (forceSinglePage || totalCalculatedHeight <= NATURAL_PAGE_1_MAX)) {
    return [{
      ...resumeData,
      isContinuation: false,
      pageNumber: 1,
      totalPages: 1
    }];
  }

  // In explicit 2-page mode, balance content ~56/44 across Page 1 and Page 2 so neither
  // page looks sparse or leaves a lone trailing item on Page 2.
  // In auto mode, fill Page 1 naturally (~960px) before advancing to Page 2.
  const PAGE_1_MAX = forceTwoPages
    ? Math.max(540, Math.min(NATURAL_PAGE_1_MAX, Math.round(totalCalculatedHeight * 0.56)))
    : NATURAL_PAGE_1_MAX;
  const EFFECTIVE_CONT_MAX = forceTwoPages ? Number.MAX_SAFE_INTEGER : PAGE_CONT_MAX;

  // Multi-page distribution
  const pages = [];
  let currentPage = {
    ...resumeData,
    professionalSummary: '',
    experience: [],
    education: [],
    projects: [],
    skills: [],
    certifications: [],
    languages: [],
    internships: [],
    customSections: [],
    isContinuation: false,
    pageNumber: 1
  };

  let currentLimit = PAGE_1_MAX;
  let currentHeight = headerH;

  const advancePage = () => {
    // Only cap at 2 pages when explicit 2-page mode is selected; in auto mode,
    // create additional pages whenever user content overflows.
    if (forceTwoPages && pages.length >= 1) {
      return;
    }
    pages.push(currentPage);
    currentPage = {
      ...resumeData,
      personalInfo: {
        ...personalInfo,
        fullName: '',
        professionalTitle: '',
        phone: '',
        email: '',
        location: '',
        linkedin: '',
        github: '',
        website: '',
        portfolio: '',
        photo: null,
      },
      professionalSummary: '',
      experience: [],
      education: [],
      projects: [],
      skills: [],
      certifications: [],
      languages: [],
      internships: [],
      customSections: [],
      isContinuation: true,
      pageNumber: pages.length + 1
    };
    currentHeight = 0; // Header is completely omitted on continuation pages (Page 2+), giving full height to sections
    currentLimit = EFFECTIVE_CONT_MAX;
  };

  // Check section ordering preferences
  const defaultOrder = ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'publications', 'awards', 'languages'];
  const userOrder = resumeData.preferences?.sectionOrder || [];
  const sectionOrder = userOrder.length > 0 ? userOrder : defaultOrder;

  // Section Adder Functions
  const addSummary = () => {
    // Professional summary MUST ONLY ever appear on Page 1
    if (summaryH > 0 && pages.length === 0) {
      if (currentHeight + summaryH <= currentLimit) {
        currentPage.professionalSummary = professionalSummary;
        currentHeight += summaryH;
      }
    }
  };

  const addSkills = () => {
    if (skills.length > 0) {
      const sh = calcSkillsHeight(skills);
      if (currentHeight + sh > currentLimit && (currentHeight > 220 || currentPage.experience.length > 0)) {
        advancePage();
      }
      currentPage.skills = skills;
      currentHeight += sh;
    }
  };

  const addExperience = () => {
    if (experience.length > 0) {
      let expHeadingAdded = false;
      for (const job of experience) {
        const jh = calcJobHeight(job) + (expHeadingAdded ? 0 : 34);
        if (currentHeight + jh > currentLimit && (currentPage.experience.length > 0 || currentHeight > 220)) {
          advancePage();
          expHeadingAdded = false;
        }
        currentPage.experience.push(job);
        currentHeight += calcJobHeight(job) + (expHeadingAdded ? 0 : 34);
        expHeadingAdded = true;
      }
    }
  };

  const addProjects = () => {
    if (projects.length > 0) {
      let projHeadingAdded = false;
      for (const proj of projects) {
        const ph = calcProjHeight(proj) + (projHeadingAdded ? 0 : 34);
        if (currentHeight + ph > currentLimit && (currentPage.projects.length > 0 || currentPage.experience.length > 0 || currentPage.skills.length > 0)) {
          advancePage();
          projHeadingAdded = false;
        }
        currentPage.projects.push(proj);
        currentHeight += calcProjHeight(proj) + (projHeadingAdded ? 0 : 34);
        projHeadingAdded = true;
      }
    }
  };

  const addEducation = () => {
    if (education.length > 0) {
      let eduHeadingAdded = false;
      for (const edu of education) {
        const eh = calcEduHeight(edu) + (eduHeadingAdded ? 0 : 34);
        if (currentHeight + eh > currentLimit && (currentPage.education.length > 0 || currentPage.experience.length > 0 || currentPage.projects.length > 0)) {
          advancePage();
          eduHeadingAdded = false;
        }
        currentPage.education.push(edu);
        currentHeight += calcEduHeight(edu) + (eduHeadingAdded ? 0 : 34);
        eduHeadingAdded = true;
      }
    }
  };

  const addCertifications = () => {
    if (certifications.length > 0) {
      const ch = calcCertsHeight(certifications);
      if (currentHeight + ch > currentLimit && (currentHeight > 220 || currentPage.education.length > 0 || currentPage.projects.length > 0)) {
        advancePage();
      }
      currentPage.certifications = certifications;
      currentHeight += ch;
    }
  };

  const addLanguages = () => {
    if (languages.length > 0) {
      const lh = calcLangsHeight(languages);
      if (currentHeight + lh > currentLimit && (currentHeight > 220 || currentPage.certifications.length > 0)) {
        advancePage();
      }
      currentPage.languages = languages;
      currentHeight += lh;
    }
  };

  const addInternships = () => {
    if (internships.length > 0) {
      let internHeadingAdded = false;
      for (const intern of internships) {
        const ih = calcInternshipHeight(intern) + (internHeadingAdded ? 0 : 34);
        if (currentHeight + ih > currentLimit && (currentPage.internships.length > 0 || currentHeight > 220)) {
          advancePage();
          internHeadingAdded = false;
        }
        currentPage.internships.push(intern);
        currentHeight += calcInternshipHeight(intern) + (internHeadingAdded ? 0 : 34);
        internHeadingAdded = true;
      }
    }
  };

  const addCustomSections = () => {
    if (customSections.length === 0) return;
    for (const sec of customSections) {
      const sh = calcCustomSectionHeight(sec);
      if (sh <= 0) continue;
      const secItems = Array.isArray(sec?.items) ? sec.items : [];
      if (!sec?.content && secItems.length > 1) {
        let chunk = { ...sec, items: [] };
        let headingAdded = false;
        for (const it of secItems) {
          let itemH = 22;
          if (it?.description) {
            const lines = String(it.description)
              .split(/\r?\n/)
              .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
            itemH += lines * 15 + 4;
          }
          const needed = itemH + (headingAdded ? 0 : 34);
          if (currentHeight + needed > currentLimit && (chunk.items.length > 0 || currentHeight > 120)) {
            if (chunk.items.length > 0) {
              currentPage.customSections.push(chunk);
            }
            advancePage();
            chunk = { ...sec, items: [] };
            headingAdded = false;
          }
          chunk.items.push(it);
          currentHeight += itemH + (headingAdded ? 0 : 34);
          headingAdded = true;
        }
        if (chunk.items.length > 0) {
          currentPage.customSections.push(chunk);
          currentHeight += 12;
        }
      } else {
        if (currentHeight + sh > currentLimit && currentHeight > 120) {
          advancePage();
        }
        currentPage.customSections.push(sec);
        currentHeight += sh;
      }
    }
  };

  const dispatchMap = {
    summary: addSummary,
    skills: addSkills,
    experience: addExperience,
    projects: addProjects,
    education: addEducation,
    certifications: addCertifications,
    languages: addLanguages,
    internships: addInternships,
  };

  // Execute sections according to dynamic section order
  sectionOrder.forEach(secKey => {
    const fn = dispatchMap[secKey];
    if (fn) fn();
  });

  // Always ensure internships and custom sections are processed
  if (internships.length > 0 && !sectionOrder.includes('internships')) {
    addInternships();
  }
  if (customSections.length > 0) {
    addCustomSections();
  }

  // Add final page
  pages.push(currentPage);

  // Set totalPages on all pages
  return pages.map((page, idx) => ({
    ...page,
    pageNumber: idx + 1,
    totalPages: pages.length
  }));
}

/**
 * React hook for live resume pagination
 */
export function useResumePagination(resumeData, options = {}) {
  const pages = useMemo(() => {
    return paginateResume(resumeData, options);
  }, [
    resumeData,
    options.forceTwoPages,
    options.forceSinglePage,
    options.page1Max,
    options.pageContMax,
    options.layout,
    resumeData?.preferences?.layout,
    resumeData?.preferences?.sectionOrder
  ]);

  return {
    pages,
    pageCount: pages.length,
    isMultiPage: pages.length > 1
  };
}

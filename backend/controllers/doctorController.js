const prisma = require('../config/prisma');
const userService = require('../services/userService');
const scheduleService = require('../services/scheduleService');

async function listDoctors(req, res, next) {
  try {
    const { search, includeInactive, specialization, gender, minRating, sortBy } = req.query;
    const onlyActive = !(req.user?.role === 'admin' && includeInactive === 'true');
    const doctors = await userService.listDoctors({ search, onlyActive });

    const doctorIds = doctors.map((d) => d.id);
    const reviews = await prisma.doctorReview.groupBy({
      by: ['doctorId'],
      where: { doctorId: { in: doctorIds } },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const reviewMap = new Map(
      reviews.map((r) => [
        r.doctorId,
        { avgRating: Number((r._avg.rating || 0).toFixed(1)), reviewCount: r._count.rating },
      ])
    );

    let enriched = doctors.map((d) => {
      const stats = reviewMap.get(d.id) || { avgRating: 0, reviewCount: 0 };
      return { ...d, avgRating: stats.avgRating, reviewCount: stats.reviewCount };
    });

    if (specialization) {
      const specLower = specialization.toLowerCase();
      enriched = enriched.filter((d) => (d.specialization || '').toLowerCase().includes(specLower));
    }
    if (gender) {
      enriched = enriched.filter((d) => d.gender === gender);
    }
    if (minRating) {
      const minR = Number(minRating);
      enriched = enriched.filter((d) => d.avgRating >= minR);
    }

    if (sortBy === 'rating') {
      enriched.sort((a, b) => b.avgRating - a.avgRating);
    } else if (sortBy === 'experience') {
      enriched.sort((a, b) => (b.experienceYears || 0) - (a.experienceYears || 0));
    }

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
}

async function getDoctorDetail(req, res, next) {
  try {
    const doctor = await userService.getUserById(req.params.id);
    if (doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Dokter tidak ditemukan.' });
    }
    const [schedules, reviews] = await Promise.all([
      scheduleService.listSchedules({
        doctorId: doctor.id,
        onlyAvailable: req.user?.role === 'patient',
      }),
      prisma.doctorReview.findMany({
        where: { doctorId: doctor.id },
        include: { patient: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const avgRating =
      reviews.length > 0
        ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1))
        : 0;

    res.json({
      success: true,
      data: {
        ...doctor,
        avgRating,
        reviewCount: reviews.length,
        reviews,
        schedules,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createDoctorReview(req, res, next) {
  try {
    const { consultationId, rating, comment } = req.body;
    const consultation = await prisma.consultation.findUnique({ where: { id: consultationId } });
    if (!consultation || consultation.doctorId !== req.params.id || consultation.patientId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Konsultasi tidak valid untuk ulasan ini.' });
    }
    if (consultation.status !== 'completed') {
      return res.status(400).json({ success: false, message: 'Ulasan hanya dapat diberikan setelah konsultasi selesai.' });
    }

    const review = await prisma.doctorReview.upsert({
      where: { consultationId },
      update: { rating, comment: comment || null },
      create: {
        consultationId,
        doctorId: req.params.id,
        patientId: req.user.id,
        rating,
        comment: comment || null,
      },
    });

    res.status(201).json({ success: true, message: 'Terima kasih atas ulasan Anda.', data: review });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDoctors,
  getDoctorDetail,
  createDoctorReview,
};

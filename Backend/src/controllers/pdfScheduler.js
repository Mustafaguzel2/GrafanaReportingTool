export const scheduleDashboard = async (req, res) => {
    const { dashboardId, dateRange, companyName, cron } = req.body;

    try {
        const result = await pdfService.scheduleDashboard(dashboardId, dateRange, companyName, cron);
        res.json(result);
    } catch (error) {
        console.error('Error scheduling dashboard:', error);
        res.status(500).json({ error: 'Failed to schedule dashboard', details: error.message });
    }
}